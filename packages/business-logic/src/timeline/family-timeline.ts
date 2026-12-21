import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { VITAL_TYPES, type VitalType } from "../engagement/health-record";
import { VACCINE_SCHEDULE } from "../engagement/vaccines";
import { dateOnly, istDateString } from "../engagement/dates";

const DAY = 86_400_000;

export const TIMELINE_TYPES = ["visit", "consult", "prescription", "record", "lab", "vital", "vaccine"] as const;
export type TimelineType = (typeof TIMELINE_TYPES)[number];

export type FamilyTimelineItem = {
  id: string;
  /** ISO time the event happened (or will happen, for upcoming visits). */
  at: string;
  type: TimelineType;
  title: string;
  subtitle: string | null;
  /** Owner-only link; dropped on shared pages. */
  href: string | null;
  upcoming?: boolean;
};

/** Newest first; same-time items keep a stable order by type then id. */
export function mergeTimeline(...lists: FamilyTimelineItem[][]): FamilyTimelineItem[] {
  const order = new Map<string, number>(TIMELINE_TYPES.map((t, i) => [t, i]));
  return lists
    .flat()
    .slice()
    .sort((a, b) => {
      const d = Date.parse(b.at) - Date.parse(a.at);
      if (d) return d;
      const t = (order.get(a.type) ?? 99) - (order.get(b.type) ?? 99);
      return t || a.id.localeCompare(b.id);
    });
}

/** Group a sorted list by IST month ("2026-12"), keeping order. */
export function groupByMonth(items: FamilyTimelineItem[]): { month: string; items: FamilyTimelineItem[] }[] {
  const out: { month: string; items: FamilyTimelineItem[] }[] = [];
  for (const it of items) {
    const month = istDateString(new Date(it.at)).slice(0, 7);
    const last = out[out.length - 1];
    if (last && last.month === month) last.items.push(it);
    else out.push({ month, items: [it] });
  }
  return out;
}

/** Whole years from a date of birth, or null. */
export function ageFromDob(dob: Date | null | undefined, now = new Date()): number | null {
  if (!dob) return null;
  const n = new Date(now);
  let age = n.getUTCFullYear() - dob.getUTCFullYear();
  const m = n.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && n.getUTCDate() < dob.getUTCDate())) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}

/* ---------------- People ---------------- */

export type TimelinePerson = {
  /** "self" or a family member id. */
  key: string;
  name: string;
  relationship: string;
  dateOfBirth: Date | null;
  /** The account's own SELF row, if any. */
  selfMemberId: string | null;
};

/** The account holder plus family members, self first. */
export async function listTimelinePeople(db: PrismaClient, userId: string): Promise<TimelinePerson[]> {
  const [user, members] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    db.patientFamilyMember.findMany({
      where: { patientProfile: { userId } },
      orderBy: [{ createdAt: "asc" }],
      select: { id: true, fullName: true, relationship: true, dateOfBirth: true },
    }),
  ]);
  const selfRow = members.find((m) => m.relationship === "SELF") ?? null;
  const self: TimelinePerson = {
    key: "self",
    name: user?.name || selfRow?.fullName || "Me",
    relationship: "SELF",
    dateOfBirth: selfRow?.dateOfBirth ?? null,
    selfMemberId: selfRow?.id ?? null,
  };
  return [
    self,
    ...members
      .filter((m) => m.relationship !== "SELF")
      .map((m) => ({
        key: m.id,
        name: m.fullName,
        relationship: m.relationship,
        dateOfBirth: m.dateOfBirth,
        selfMemberId: selfRow?.id ?? null,
      })),
  ];
}

/** Resolve `member` ("self", empty, or a family member id) to a person the user owns. */
export async function resolveTimelinePerson(
  db: PrismaClient,
  userId: string,
  member: string | null | undefined,
): Promise<TimelinePerson> {
  const people = await listTimelinePeople(db, userId);
  const key = !member || member === "self" ? "self" : member;
  // A SELF row id means the account holder too.
  const person = people.find((p) => p.key === key) ?? (key === people[0]!.selfMemberId ? people[0] : undefined);
  if (!person) throw new AuthorizationError("NOT_FOUND", "Family member not found.", 404);
  return person;
}

/** Prisma filter on `familyMemberId` for one person. */
function memberWhere(p: TimelinePerson): { familyMemberId?: string | null; OR?: { familyMemberId: string | null }[] } {
  if (p.key !== "self") return { familyMemberId: p.key };
  return p.selfMemberId
    ? { OR: [{ familyMemberId: null }, { familyMemberId: p.selfMemberId }] }
    : { familyMemberId: null };
}

function doctorName(d: { displayName: string | null; user: { name: string } } | null | undefined) {
  if (!d) return null;
  return d.displayName?.trim() || d.user.name;
}

export function formatVital(type: string, value: number, value2: number | null): string {
  const spec = VITAL_TYPES[type as VitalType];
  const v = type === "bp" && value2 != null ? `${Math.round(value)}/${Math.round(value2)}` : `${Number(value.toFixed(1))}`;
  return spec ? `${v} ${spec.unit}` : v;
}

/* ---------------- Timeline ---------------- */

export type PersonTimeline = {
  person: { key: string; name: string; relationship: string; age: number | null };
  latestVitals: { type: string; label: string; value: string; takenAt: string }[];
  items: FamilyTimelineItem[];
  months: number;
  /** Older items exist before the window. */
  hasOlder: boolean;
};

/**
 * One person's health history, newest first: visits (with upcoming ones),
 * instant consults, prescriptions, records, lab bookings, vitals and vaccines.
 */
export async function personTimeline(
  db: PrismaClient,
  userId: string,
  person: TimelinePerson,
  options: { months?: number; now?: Date; includeLinks?: boolean } = {},
): Promise<PersonTimeline> {
  const now = options.now ?? new Date();
  const months = Math.min(120, Math.max(1, Math.round(options.months ?? 24)));
  const since = new Date(now.getTime() - months * 30.44 * DAY);
  const links = options.includeLinks !== false;
  const mw = memberWhere(person);
  const take = 300;

  const [appts, consults, rxs, records, labs, vitals, vaccines] = await Promise.all([
    db.appointment.findMany({
      where: {
        patientUserId: userId,
        AND: [
          mw,
          {
            OR: [
              { status: { in: ["COMPLETED"] }, startsAt: { gte: since } },
              { status: { in: ["CONFIRMED", "PENDING_CONFIRMATION", "CHECKED_IN"] }, startsAt: { gte: now } },
            ],
          },
        ],
      },
      orderBy: { startsAt: "desc" },
      take,
      select: {
        id: true,
        startsAt: true,
        status: true,
        modality: true,
        doctor: {
          select: {
            displayName: true,
            user: { select: { name: true } },
            specialities: { take: 1, select: { speciality: { select: { name: true } } } },
          },
        },
        clinicBranch: { select: { name: true } },
        practiceLocation: { select: { name: true } },
      },
    }),
    db.instantConsult.findMany({
      where: { patientUserId: userId, AND: [mw], status: { in: ["ACTIVE", "COMPLETED"] }, createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      take,
      select: {
        id: true,
        createdAt: true,
        acceptedAt: true,
        appointmentId: true,
        speciality: { select: { name: true } },
        doctor: { select: { displayName: true, user: { select: { name: true } } } },
      },
    }),
    db.prescription.findMany({
      where: {
        patientUserId: userId,
        createdAt: { gte: since },
        appointment: mw,
      },
      orderBy: { createdAt: "desc" },
      take,
      select: {
        id: true,
        createdAt: true,
        appointmentId: true,
        doctor: { select: { displayName: true, user: { select: { name: true } } } },
        items: { orderBy: { sortOrder: "asc" }, select: { medicineName: true } },
      },
    }),
    db.healthRecord.findMany({
      where: { ownerUserId: userId, AND: [mw], recordDate: { gte: dateOnly(istDateString(since)) } },
      orderBy: { recordDate: "desc" },
      take,
      select: { id: true, kind: true, title: true, recordDate: true, source: true },
    }),
    db.labBooking.findMany({
      where: {
        patientUserId: userId,
        AND: [mw],
        status: { notIn: ["PENDING_PAYMENT", "CANCELLED"] },
        slotStart: { gte: since },
      },
      orderBy: { slotStart: "desc" },
      take,
      select: {
        id: true,
        status: true,
        slotStart: true,
        reportReadyAt: true,
        reportRecordId: true,
        clinic: { select: { name: true } },
        items: { select: { name: true } },
      },
    }),
    db.vitalReading.findMany({
      where: { ownerUserId: userId, AND: [mw], takenAt: { gte: since } },
      orderBy: { takenAt: "desc" },
      take,
      select: { id: true, type: true, value: true, value2: true, context: true, takenAt: true },
    }),
    db.vaccineDose.findMany({
      where: {
        userId,
        subjectKey: { in: person.key === "self" ? ["self", ...(person.selfMemberId ? [person.selfMemberId] : [])] : [person.key] },
        givenOn: { not: null, gte: dateOnly(istDateString(since)) },
      },
      orderBy: { givenOn: "desc" },
      take,
      select: { id: true, vaccineKey: true, givenOn: true, note: true },
    }),
  ]);

  const consultAppts = new Set(consults.map((c) => c.appointmentId).filter(Boolean));
  const vaccineLabel = new Map(VACCINE_SCHEDULE.map((v) => [v.key, v.label]));

  const items = mergeTimeline(
    appts
      .filter((a) => !consultAppts.has(a.id))
      .map((a) => {
        const upcoming = a.startsAt.getTime() >= now.getTime() && a.status !== "COMPLETED";
        const spec = a.doctor.specialities[0]?.speciality.name ?? null;
        const where = a.clinicBranch?.name || a.practiceLocation?.name || null;
        return {
          id: `visit-${a.id}`,
          at: a.startsAt.toISOString(),
          type: "visit" as const,
          title: `${upcoming ? "Upcoming visit" : a.modality === "TELEMEDICINE" ? "Video visit" : a.modality === "HOME_VISIT" ? "Home visit" : "Visit"} with ${doctorName(a.doctor)}`,
          subtitle: [spec, where].filter(Boolean).join(" · ") || null,
          href: links ? `/patient/visit/${a.id}` : null,
          ...(upcoming ? { upcoming: true } : {}),
        };
      }),
    consults.map((c) => ({
      id: `consult-${c.id}`,
      at: (c.acceptedAt ?? c.createdAt).toISOString(),
      type: "consult" as const,
      title: `Online consult${c.doctor ? ` with ${doctorName(c.doctor)}` : ""}`,
      subtitle: c.speciality.name,
      href: links ? "/patient/consults" : null,
    })),
    rxs.map((p) => ({
      id: `rx-${p.id}`,
      at: p.createdAt.toISOString(),
      type: "prescription" as const,
      title: `Prescription from ${doctorName(p.doctor)}`,
      subtitle: p.items.length ? p.items.map((i) => i.medicineName).slice(0, 4).join(", ") + (p.items.length > 4 ? ` and ${p.items.length - 4} more` : "") : null,
      href: links ? `/patient/visit/${p.appointmentId}` : null,
    })),
    records.map((r) => ({
      id: `record-${r.id}`,
      at: r.recordDate.toISOString(),
      type: "record" as const,
      title: r.title,
      subtitle: [r.kind.replace(/_/g, " "), r.source === "clinic" ? "from clinic" : null].filter(Boolean).join(" · ") || null,
      href: links ? `/api/v1/me/health-records/${r.id}` : null,
    })),
    labs.map((l) => ({
      id: `lab-${l.id}`,
      at: (l.reportReadyAt ?? l.slotStart).toISOString(),
      type: "lab" as const,
      title: l.items.length ? l.items.map((i) => i.name).slice(0, 3).join(", ") + (l.items.length > 3 ? ` and ${l.items.length - 3} more` : "") : "Lab tests",
      subtitle: [l.clinic.name, l.reportRecordId ? "Report ready" : l.status.replace(/_/g, " ").toLowerCase()].join(" · "),
      href: links ? (l.reportRecordId ? `/api/v1/me/health-records/${l.reportRecordId}` : "/patient/lab-tests") : null,
    })),
    vitals.map((v) => ({
      id: `vital-${v.id}`,
      at: v.takenAt.toISOString(),
      type: "vital" as const,
      title: `${VITAL_TYPES[v.type as VitalType]?.label ?? v.type} ${formatVital(v.type, v.value, v.value2)}`,
      subtitle: v.context ? v.context.replace(/_/g, " ") : null,
      href: null,
    })),
    vaccines.map((v) => ({
      id: `vaccine-${v.id}`,
      at: v.givenOn!.toISOString(),
      type: "vaccine" as const,
      title: vaccineLabel.get(v.vaccineKey) ?? v.vaccineKey,
      subtitle: v.note,
      href: links ? "/patient/vaccines" : null,
    })),
  );

  // Latest value per vital type (any age), for the cards at the top.
  const latest = await db.vitalReading.findMany({
    where: { ownerUserId: userId, AND: [mw] },
    orderBy: { takenAt: "desc" },
    distinct: ["type"],
    select: { type: true, value: true, value2: true, takenAt: true },
  });
  const order = Object.keys(VITAL_TYPES);
  const latestVitals = latest
    .sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type))
    .map((v) => ({
      type: v.type,
      label: VITAL_TYPES[v.type as VitalType]?.label ?? v.type,
      value: formatVital(v.type, v.value, v.value2),
      takenAt: v.takenAt.toISOString(),
    }));

  // Anything before the window?
  const older =
    months >= 120
      ? null
      : await db.appointment.findFirst({
          where: { patientUserId: userId, AND: [mw], status: "COMPLETED", startsAt: { lt: since } },
          select: { id: true },
        }) ??
        (await db.healthRecord.findFirst({
          where: { ownerUserId: userId, AND: [mw], recordDate: { lt: since } },
          select: { id: true },
        })) ??
        (await db.vitalReading.findFirst({
          where: { ownerUserId: userId, AND: [mw], takenAt: { lt: since } },
          select: { id: true },
        }));

  return {
    person: {
      key: person.key,
      name: person.name,
      relationship: person.relationship,
      age: ageFromDob(person.dateOfBirth, now),
    },
    latestVitals,
    items,
    months,
    hasOlder: Boolean(older),
  };
}

/** Active medicines for one person (for the shared summary). */
export async function personActiveMedicines(db: PrismaClient, userId: string, person: TimelinePerson, now = new Date()) {
  const today = dateOnly(istDateString(now));
  const rows = await db.medicineReminder.findMany({
    where: {
      userId,
      active: true,
      AND: [memberWhere(person), { OR: [{ endDate: null }, { endDate: { gte: today } }] }],
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, medicineName: true, dosage: true, times: true, instructions: true },
  });
  return rows.map((r) => ({
    id: r.id,
    medicineName: r.medicineName,
    dosage: r.dosage,
    instructions: r.instructions,
    timesPerDay: r.times.length,
  }));
}
