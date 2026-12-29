import type { Prisma, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { istDateString } from "../engagement/dates";

/** Whose prescriptions: one doctor's, or those written at one clinic (optionally one doctor there). */
export type RxReportScope =
  | { doctorProfileId: string }
  | { clinicId: string; doctorProfileId?: string | null };

export const RX_REPORT_PERIODS = [7, 30, 90] as const;
export type RxReportPeriod = (typeof RX_REPORT_PERIODS)[number];

export function rxReportPeriod(raw: unknown): RxReportPeriod {
  const n = Number(raw);
  return (RX_REPORT_PERIODS as readonly number[]).includes(n)
    ? (n as RxReportPeriod)
    : 30;
}

function scopeWhere(
  scope: RxReportScope,
  from: Date,
  to: Date,
): Prisma.PrescriptionWhereInput {
  const base: Prisma.PrescriptionWhereInput = {
    createdAt: { gte: from, lt: to },
  };
  if ("clinicId" in scope) {
    return {
      ...base,
      appointment: { clinicBranch: { clinicId: scope.clinicId } },
      ...(scope.doctorProfileId
        ? { doctorProfileId: scope.doctorProfileId }
        : {}),
    };
  }
  return { ...base, doctorProfileId: scope.doctorProfileId };
}

/** [from, to) covering the last `days` IST calendar days, today included. */
function periodBounds(days: number, now: Date) {
  const firstDay = istDateString(now, -(days - 1));
  const from = new Date(`${firstDay}T00:00:00+05:30`);
  const to = new Date(`${istDateString(now, 1)}T00:00:00+05:30`);
  return { firstDay, from, to };
}

export type RxReport = {
  days: number;
  total: number;
  /** Prescriptions signed again after a change. */
  revised: number;
  avgMedicines: number;
  perDay: { date: string; value: number }[];
  topMedicines: {
    name: string;
    generic: string | null;
    count: number;
    prescriptions: number;
  }[];
  startedFrom: {
    template: number;
    repeat: number;
    blank: number;
    unknown: number;
  };
  topTemplates: { name: string; count: number }[];
  safetyOverrides: number;
  byDoctor: {
    doctorProfileId: string;
    name: string;
    total: number;
    avgMedicines: number;
    templateShare: number;
  }[];
};

/**
 * Prescription numbers for a doctor or a clinic: how many per day, the
 * medicines written most, how often templates or "repeat last" were used,
 * and how often a safety warning was overridden.
 */
export async function prescriptionReport(
  db: PrismaClient,
  scope: RxReportScope,
  days: RxReportPeriod = 30,
  now = new Date(),
): Promise<RxReport> {
  const { firstDay, from, to } = periodBounds(days, now);
  const rows = await db.prescription.findMany({
    where: scopeWhere(scope, from, to),
    select: {
      id: true,
      createdAt: true,
      currentVersion: true,
      startedFrom: true,
      templateId: true,
      doctorProfileId: true,
      doctor: {
        select: { displayName: true, user: { select: { name: true } } },
      },
      items: { select: { medicineName: true, genericName: true } },
    },
    orderBy: { createdAt: "asc" },
    take: 20_000,
  });

  const perDayMap = new Map<string, number>();
  for (let i = 0; i < days; i += 1)
    perDayMap.set(istDateString(new Date(`${firstDay}T12:00:00+05:30`), i), 0);
  const meds = new Map<
    string,
    { name: string; generic: string | null; count: number; rx: Set<string> }
  >();
  const started = { template: 0, repeat: 0, blank: 0, unknown: 0 };
  const templateCounts = new Map<string, number>();
  const doctors = new Map<
    string,
    { name: string; total: number; items: number; template: number }
  >();
  let itemTotal = 0;

  for (const r of rows) {
    const day = istDateString(r.createdAt);
    perDayMap.set(day, (perDayMap.get(day) ?? 0) + 1);
    itemTotal += r.items.length;
    for (const it of r.items) {
      const key = it.medicineName.trim().toLowerCase().replace(/\s+/g, " ");
      if (!key) continue;
      const m = meds.get(key) ?? {
        name: it.medicineName.trim(),
        generic: it.genericName ?? null,
        count: 0,
        rx: new Set(),
      };
      m.count += 1;
      m.rx.add(r.id);
      if (!m.generic && it.genericName) m.generic = it.genericName;
      meds.set(key, m);
    }
    const from_ = r.startedFrom as keyof typeof started | null;
    if (from_ && from_ in started) started[from_] += 1;
    else started.unknown += 1;
    if (r.startedFrom === "template" && r.templateId)
      templateCounts.set(
        r.templateId,
        (templateCounts.get(r.templateId) ?? 0) + 1,
      );
    const d = doctors.get(r.doctorProfileId) ?? {
      name: r.doctor.displayName?.trim() || r.doctor.user.name,
      total: 0,
      items: 0,
      template: 0,
    };
    d.total += 1;
    d.items += r.items.length;
    if (r.startedFrom === "template") d.template += 1;
    doctors.set(r.doctorProfileId, d);
  }

  const [templates, audits] = await Promise.all([
    templateCounts.size
      ? db.rxTemplate.findMany({
          where: { id: { in: [...templateCounts.keys()] } },
          select: { id: true, name: true },
        })
      : [],
    rows.length
      ? db.auditLog.findMany({
          where: {
            entityType: "prescription",
            entityId: { in: rows.map((r) => r.id) },
            action: { in: ["prescription.created", "prescription.updated"] },
          },
          select: { metadata: true },
        })
      : [],
  ]);
  const safetyOverrides = audits.filter((a) => {
    const o = (a.metadata as Record<string, unknown> | null)?.safetyOverrides;
    return Array.isArray(o) && o.length > 0;
  }).length;
  const templateName = new Map(templates.map((t) => [t.id, t.name]));

  const round1 = (n: number) => Math.round(n * 10) / 10;
  return {
    days,
    total: rows.length,
    revised: rows.filter((r) => r.currentVersion > 1).length,
    avgMedicines: rows.length ? round1(itemTotal / rows.length) : 0,
    perDay: [...perDayMap.entries()].map(([date, value]) => ({ date, value })),
    topMedicines: [...meds.values()]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 10)
      .map((m) => ({
        name: m.name,
        generic: m.generic,
        count: m.count,
        prescriptions: m.rx.size,
      })),
    startedFrom: started,
    topTemplates: [...templateCounts.entries()]
      .map(([id, count]) => ({
        name: templateName.get(id) ?? "Deleted template",
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
    safetyOverrides,
    byDoctor: [...doctors.entries()]
      .map(([doctorProfileId, d]) => ({
        doctorProfileId,
        name: d.name,
        total: d.total,
        avgMedicines: round1(d.items / d.total),
        templateShare: Math.round((d.template / d.total) * 100),
      }))
      .sort((a, b) => b.total - a.total),
  };
}

export type ClinicRxRow = {
  id: string;
  appointmentId: string;
  rxNumber: string | null;
  version: number;
  createdAt: string;
  signedAt: string | null;
  doctorName: string;
  patientName: string;
  diagnosis: string | null;
  medicines: string[];
};

/** Prescriptions written at a clinic's branches, newest first. Read-only: clinics cannot edit them. */
export async function listClinicPrescriptions(
  db: PrismaClient,
  clinicId: string,
  opts: {
    doctorProfileId?: string | null;
    days?: RxReportPeriod;
    q?: string | null;
    take?: number;
    now?: Date;
  } = {},
): Promise<ClinicRxRow[]> {
  const { from, to } = periodBounds(opts.days ?? 30, opts.now ?? new Date());
  const q = opts.q?.trim().slice(0, 60);
  const rows = await db.prescription.findMany({
    where: {
      ...scopeWhere(
        { clinicId, doctorProfileId: opts.doctorProfileId },
        from,
        to,
      ),
      ...(q
        ? {
            OR: [
              { rxNumber: { contains: q, mode: "insensitive" } },
              {
                appointment: {
                  patient: { name: { contains: q, mode: "insensitive" } },
                },
              },
              {
                appointment: {
                  familyMember: {
                    fullName: { contains: q, mode: "insensitive" },
                  },
                },
              },
              {
                items: {
                  some: { medicineName: { contains: q, mode: "insensitive" } },
                },
              },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: Math.min(opts.take ?? 50, 1000),
    select: {
      id: true,
      appointmentId: true,
      rxNumber: true,
      currentVersion: true,
      createdAt: true,
      signedAt: true,
      diagnosis: true,
      doctor: {
        select: { displayName: true, user: { select: { name: true } } },
      },
      appointment: {
        select: {
          patient: { select: { name: true } },
          familyMember: { select: { fullName: true, relationship: true } },
        },
      },
      items: { select: { medicineName: true }, orderBy: { sortOrder: "asc" } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    appointmentId: r.appointmentId,
    rxNumber: r.rxNumber,
    version: r.currentVersion,
    createdAt: r.createdAt.toISOString(),
    signedAt: r.signedAt?.toISOString() ?? null,
    doctorName: r.doctor.displayName?.trim() || r.doctor.user.name,
    patientName:
      r.appointment.familyMember &&
      r.appointment.familyMember.relationship !== "SELF"
        ? r.appointment.familyMember.fullName
        : r.appointment.patient.name,
    diagnosis: r.diagnosis,
    medicines: r.items.map((i) => i.medicineName),
  }));
}

/** Doctors who wrote prescriptions at the clinic, for the filter dropdown. */
export async function clinicPrescribers(db: PrismaClient, clinicId: string) {
  const rows = await db.prescription.findMany({
    where: { appointment: { clinicBranch: { clinicId } } },
    distinct: ["doctorProfileId"],
    select: {
      doctorProfileId: true,
      doctor: {
        select: { displayName: true, user: { select: { name: true } } },
      },
    },
  });
  return rows
    .map((r) => ({
      id: r.doctorProfileId,
      name: r.doctor.displayName?.trim() || r.doctor.user.name,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The clinic a signed-in owner runs, for the clinic prescription pages and API. */
export async function ownedClinicIdOrThrow(
  db: PrismaClient,
  userId: string,
): Promise<string> {
  const m = await db.clinicMembership.findFirst({
    where: { userId, role: "OWNER" },
    orderBy: { createdAt: "asc" },
    select: { clinicId: true },
  });
  if (!m)
    throw new AuthorizationError(
      "CLINIC_NOT_FOUND",
      "Only a clinic owner can see this.",
      403,
    );
  return m.clinicId;
}
