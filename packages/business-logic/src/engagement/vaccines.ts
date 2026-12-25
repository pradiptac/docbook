import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { notifyUser } from "./inbox";
import { appLink } from "./whatsapp";
import { istDateString } from "./dates";

const DAY = 86_400_000;

/**
 * Childhood vaccines following the Indian Academy of Pediatrics (IAP) schedule.
 * `ageDays` is when a dose is due; the paediatrician has the final word.
 */
export const VACCINE_SCHEDULE: { key: string; label: string; group: string; ageDays: number }[] = [
  { key: "bcg", label: "BCG", group: "birth", ageDays: 0 },
  { key: "opv0", label: "OPV (birth dose)", group: "birth", ageDays: 0 },
  { key: "hepb1", label: "Hepatitis B 1", group: "birth", ageDays: 0 },
  { key: "dtp1", label: "DTwP / DTaP 1", group: "6w", ageDays: 42 },
  { key: "ipv1", label: "IPV 1", group: "6w", ageDays: 42 },
  { key: "hib1", label: "Hib 1", group: "6w", ageDays: 42 },
  { key: "hepb2", label: "Hepatitis B 2", group: "6w", ageDays: 42 },
  { key: "rota1", label: "Rotavirus 1", group: "6w", ageDays: 42 },
  { key: "pcv1", label: "PCV 1", group: "6w", ageDays: 42 },
  { key: "dtp2", label: "DTwP / DTaP 2", group: "10w", ageDays: 70 },
  { key: "ipv2", label: "IPV 2", group: "10w", ageDays: 70 },
  { key: "hib2", label: "Hib 2", group: "10w", ageDays: 70 },
  { key: "hepb3", label: "Hepatitis B 3", group: "10w", ageDays: 70 },
  { key: "rota2", label: "Rotavirus 2", group: "10w", ageDays: 70 },
  { key: "pcv2", label: "PCV 2", group: "10w", ageDays: 70 },
  { key: "dtp3", label: "DTwP / DTaP 3", group: "14w", ageDays: 98 },
  { key: "ipv3", label: "IPV 3", group: "14w", ageDays: 98 },
  { key: "hib3", label: "Hib 3", group: "14w", ageDays: 98 },
  { key: "hepb4", label: "Hepatitis B 4", group: "14w", ageDays: 98 },
  { key: "rota3", label: "Rotavirus 3", group: "14w", ageDays: 98 },
  { key: "pcv3", label: "PCV 3", group: "14w", ageDays: 98 },
  { key: "flu1", label: "Influenza 1", group: "6m", ageDays: 183 },
  { key: "flu2", label: "Influenza 2", group: "7m", ageDays: 213 },
  { key: "mmr1", label: "MMR 1", group: "9m", ageDays: 274 },
  { key: "tcv", label: "Typhoid conjugate", group: "9m", ageDays: 274 },
  { key: "hepa1", label: "Hepatitis A 1", group: "12m", ageDays: 365 },
  { key: "mmr2", label: "MMR 2", group: "15m", ageDays: 456 },
  { key: "var1", label: "Varicella 1", group: "15m", ageDays: 456 },
  { key: "pcvb", label: "PCV booster", group: "15m", ageDays: 456 },
  { key: "dtpb1", label: "DTwP / DTaP booster 1", group: "16m", ageDays: 487 },
  { key: "ipvb1", label: "IPV booster", group: "16m", ageDays: 487 },
  { key: "hibb1", label: "Hib booster", group: "16m", ageDays: 487 },
  { key: "hepa2", label: "Hepatitis A 2", group: "18m", ageDays: 548 },
  { key: "var2", label: "Varicella 2", group: "18m", ageDays: 548 },
  { key: "dtpb2", label: "DTwP / DTaP booster 2", group: "4y", ageDays: 1461 },
  { key: "mmr3", label: "MMR 3", group: "4y", ageDays: 1461 },
  { key: "hpv1", label: "HPV 1", group: "9y", ageDays: 3287 },
  { key: "hpv2", label: "HPV 2", group: "9y", ageDays: 3470 },
  { key: "tdap", label: "Tdap", group: "10y", ageDays: 3652 },
];

const KEYS = new Set(VACCINE_SCHEDULE.map((v) => v.key));
/** Children only: the schedule ends at 12. */
const MAX_AGE_DAYS = 18 * 365;

export type VaccineState = "given" | "overdue" | "due" | "upcoming";

export function vaccineState(dueOn: Date, givenOn: Date | null, now: Date): VaccineState {
  if (givenOn) return "given";
  const diff = dueOn.getTime() - now.getTime();
  if (diff < -28 * DAY) return "overdue";
  if (diff <= 14 * DAY) return "due";
  return "upcoming";
}

function ageLabel(dob: Date, now: Date) {
  const months = Math.floor((now.getTime() - dob.getTime()) / (30.44 * DAY));
  if (months < 1) return `${Math.max(0, Math.floor((now.getTime() - dob.getTime()) / (7 * DAY)))} weeks`;
  if (months < 24) return `${months} months`;
  return `${Math.floor(months / 12)} years`;
}

async function ownMembers(db: PrismaClient, userId: string) {
  return db.patientFamilyMember.findMany({
    where: { patientProfile: { userId } },
    orderBy: [{ dateOfBirth: "desc" }, { createdAt: "asc" }],
    select: { id: true, fullName: true, relationship: true, dateOfBirth: true },
  });
}

export async function listVaccinePlans(db: PrismaClient, userId: string, now = new Date()) {
  const [members, doses] = await Promise.all([
    ownMembers(db, userId),
    db.vaccineDose.findMany({ where: { userId } }),
  ]);
  const byKey = new Map(doses.map((d) => [`${d.subjectKey}:${d.vaccineKey}`, d]));
  const children = members.filter((m) => m.dateOfBirth && now.getTime() - m.dateOfBirth.getTime() < MAX_AGE_DAYS * DAY);
  const needDob = members.filter((m) => !m.dateOfBirth && (m.relationship === "CHILD" || m.relationship === "OTHER"));
  return {
    subjects: children.map((m) => vaccineSubject(m, byKey, now)),
    needDob: needDob.map((m) => ({ key: m.id, name: m.fullName })),
  };
}

/** One child's vaccine plan; `byKey` maps `${memberId}:${vaccineKey}` to the saved dose. */
export function vaccineSubject(
  m: { id: string; fullName: string; dateOfBirth: Date | null },
  byKey: Map<string, { givenOn: Date | null; note: string | null }>,
  now: Date,
) {
  const dob = m.dateOfBirth!;
  const items = VACCINE_SCHEDULE.map((v) => {
    const dueOn = new Date(dob.getTime() + v.ageDays * DAY);
    const row = byKey.get(`${m.id}:${v.key}`);
    const givenOn = row?.givenOn ?? null;
    return {
      key: v.key,
      label: v.label,
      group: v.group,
      dueOn: dueOn.toISOString().slice(0, 10),
      givenOn: givenOn ? givenOn.toISOString().slice(0, 10) : null,
      note: row?.note ?? null,
      state: vaccineState(dueOn, givenOn, now),
    };
  });
  const count = (s: VaccineState) => items.filter((i) => i.state === s).length;
  return {
    key: m.id,
    name: m.fullName,
    dob: dob.toISOString().slice(0, 10),
    age: ageLabel(dob, now),
    items,
    counts: { given: count("given"), overdue: count("overdue"), due: count("due"), upcoming: count("upcoming") },
  };
}

export async function markVaccine(
  db: PrismaClient,
  userId: string,
  input: { subjectKey: string; vaccineKey: string; givenOn: string | null; note?: string | null },
  now = new Date(),
) {
  if (!KEYS.has(input.vaccineKey)) throw new AuthorizationError("VALIDATION_ERROR", "Unknown vaccine.", 400);
  const member = await db.patientFamilyMember.findFirst({
    where: { id: input.subjectKey, patientProfile: { userId } },
    select: { id: true, dateOfBirth: true },
  });
  if (!member) throw new AuthorizationError("NOT_FOUND", "Family member not found.", 404);
  let givenOn: Date | null = null;
  if (input.givenOn) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.givenOn)) throw new AuthorizationError("VALIDATION_ERROR", "Use a valid date.", 400);
    givenOn = new Date(`${input.givenOn}T00:00:00Z`);
    if (givenOn.getTime() > now.getTime() + DAY) throw new AuthorizationError("VALIDATION_ERROR", "The date can't be in the future.", 400);
    if (member.dateOfBirth && givenOn.getTime() < member.dateOfBirth.getTime() - DAY) {
      throw new AuthorizationError("VALIDATION_ERROR", "The date is before the date of birth.", 400);
    }
  }
  const note = input.note?.trim().slice(0, 200) || null;
  await db.vaccineDose.upsert({
    where: { userId_subjectKey_vaccineKey: { userId, subjectKey: member.id, vaccineKey: input.vaccineKey } },
    create: { userId, subjectKey: member.id, vaccineKey: input.vaccineKey, givenOn, note },
    update: { givenOn, note },
  });
  return { ok: true as const };
}

/**
 * Sweep: one gentle reminder per child per day for doses that fall due in the
 * next 3 days (or today), each dose reminded once.
 */
export async function sendVaccineReminders(db: PrismaClient, now = new Date()) {
  // Morning only (9–11 am IST); doses are marked as reminded so repeats are no-ops.
  const istHour = new Date(now.getTime() + 5.5 * 3600_000).getUTCHours();
  if (istHour < 9 || istHour >= 11) return { vaccineReminders: 0 };
  const oldest = new Date(now.getTime() - (VACCINE_SCHEDULE.at(-1)!.ageDays + 4) * DAY);
  const members = await db.patientFamilyMember.findMany({
    where: { dateOfBirth: { gte: oldest, lte: now } },
    select: { id: true, fullName: true, dateOfBirth: true, patientProfile: { select: { userId: true } } },
    take: 5000,
  });
  let sent = 0;
  for (const m of members) {
    const userId = m.patientProfile.userId;
    const dob = m.dateOfBirth!;
    const due = VACCINE_SCHEDULE.filter((v) => {
      const t = dob.getTime() + v.ageDays * DAY - now.getTime();
      return t >= -DAY && t <= 3 * DAY;
    });
    if (!due.length) continue;
    const rows = await db.vaccineDose.findMany({
      where: { userId, subjectKey: m.id, vaccineKey: { in: due.map((d) => d.key) } },
    });
    const done = new Set(rows.filter((r) => r.givenOn || r.remindedAt).map((r) => r.vaccineKey));
    const pending = due.filter((d) => !done.has(d.key));
    if (!pending.length) continue;
    for (const d of pending) {
      await db.vaccineDose.upsert({
        where: { userId_subjectKey_vaccineKey: { userId, subjectKey: m.id, vaccineKey: d.key } },
        create: { userId, subjectKey: m.id, vaccineKey: d.key, remindedAt: now },
        update: { remindedAt: now },
      });
    }
    const names = pending.map((p) => p.label).join(", ");
    const when = istDateString(new Date(dob.getTime() + pending[0]!.ageDays * DAY));
    await notifyUser(
      db,
      {
        userId,
        kind: "vaccine",
        title: `${m.fullName}'s vaccines are due`,
        body: `${names} — due around ${when}. Book with your paediatrician.`,
        href: "/patient/vaccines",
      },
      { now, whatsapp: { template: "vaccine_due", params: [m.fullName, names, appLink("/patient/vaccines")] } },
    );
    sent += 1;
  }
  return { vaccineReminders: sent };
}
