import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getHealthProfile, saveHealthProfile } from "../prescriptions/safety";
import { notifyUser } from "./inbox";
import { istDateString } from "./dates";

/**
 * Plan F2: a pregnancy companion. Week by week from the last period (or the
 * due date), the usual check-ups, scans, tests and vaccines in Indian
 * practice, a kick counter from 28 weeks and the signs that mean "call your
 * doctor now". The doctor's advice always comes first; the schedule is a
 * guide.
 */

const DAY = 86_400_000;
export const PREGNANCY_DAYS = 280;

export type PregnancyItemKind =
  "visit" | "test" | "scan" | "vaccine" | "plan" | "habit";

/** Weeks are completed weeks of pregnancy, counted from the last period. */
export const PREGNANCY_SCHEDULE: {
  key: string;
  label: string;
  hint: string;
  kind: PregnancyItemKind;
  fromWeek: number;
  toWeek: number;
}[] = [
  {
    key: "folic",
    label: "Folic acid every day",
    hint: "Best started before pregnancy and kept up to 12 weeks.",
    kind: "habit",
    fromWeek: 0,
    toWeek: 12,
  },
  {
    key: "first_visit",
    label: "First check-up with your doctor",
    hint: "Weight, blood pressure, your history and a plan for the months ahead.",
    kind: "visit",
    fromWeek: 6,
    toWeek: 12,
  },
  {
    key: "first_tests",
    label: "First blood and urine tests",
    hint: "Usually blood group, haemoglobin, sugar, thyroid, HIV, hepatitis B and syphilis.",
    kind: "test",
    fromWeek: 6,
    toWeek: 12,
  },
  {
    key: "dating_scan",
    label: "Early ultrasound",
    hint: "Confirms the pregnancy and the due date.",
    kind: "scan",
    fromWeek: 6,
    toWeek: 10,
  },
  {
    key: "nt_scan",
    label: "NT scan and double marker test",
    hint: "A screening scan with a blood test, done in a narrow window.",
    kind: "scan",
    fromWeek: 11,
    toWeek: 14,
  },
  {
    key: "td1",
    label: "Td (tetanus) vaccine, first dose",
    hint: "Given at an early visit.",
    kind: "vaccine",
    fromWeek: 12,
    toWeek: 20,
  },
  {
    key: "td2",
    label: "Td (tetanus) vaccine, second dose",
    hint: "Four weeks after the first dose.",
    kind: "vaccine",
    fromWeek: 16,
    toWeek: 24,
  },
  {
    key: "iron_calcium",
    label: "Iron and calcium tablets every day",
    hint: "Usually from the fourth month, as your doctor advises.",
    kind: "habit",
    fromWeek: 14,
    toWeek: 40,
  },
  {
    key: "anomaly_scan",
    label: "Anomaly scan (level 2 / TIFFA)",
    hint: "A detailed scan of how the baby is forming.",
    kind: "scan",
    fromWeek: 18,
    toWeek: 22,
  },
  {
    key: "ogtt",
    label: "Sugar test for pregnancy diabetes (OGTT)",
    hint: "A glucose drink and blood tests over two hours.",
    kind: "test",
    fromWeek: 24,
    toWeek: 28,
  },
  {
    key: "kicks",
    label: "Count the baby's kicks every day",
    hint: "Use the kick counter below. Call your doctor if movements slow down.",
    kind: "habit",
    fromWeek: 28,
    toWeek: 40,
  },
  {
    key: "third_tests",
    label: "Repeat blood count and urine test",
    hint: "Checks for anaemia and infection late in pregnancy.",
    kind: "test",
    fromWeek: 28,
    toWeek: 32,
  },
  {
    key: "growth_scan",
    label: "Growth scan with Doppler",
    hint: "Checks the baby's growth and blood flow.",
    kind: "scan",
    fromWeek: 28,
    toWeek: 34,
  },
  {
    key: "birth_plan",
    label: "Choose the hospital and pack a bag",
    hint: "Papers, reports, clothes for you and the baby, and how you'll get there.",
    kind: "plan",
    fromWeek: 32,
    toWeek: 36,
  },
  {
    key: "weekly_visits",
    label: "Weekly check-ups from 36 weeks",
    hint: "Your doctor checks the baby's position and your blood pressure.",
    kind: "visit",
    fromWeek: 36,
    toWeek: 40,
  },
];

const ITEM_KEYS = new Set(
  PREGNANCY_SCHEDULE.filter((i) => i.kind !== "habit").map((i) => i.key),
);

/** Signs that need a doctor today, shown on every page of the companion. */
export const PREGNANCY_WARNING_SIGNS = [
  "Bleeding from the vagina",
  "Severe headache, blurred vision, or sudden swelling of the face or hands",
  "The baby moving less than usual (from 28 weeks)",
  "Water leaking or gushing from the vagina",
  "Severe pain in the belly",
  "Fever of 38 °C (100.4 °F) or more",
  "Fits, fainting or trouble breathing",
];

/** Roughly how big the baby is, by completed week. */
const BABY_SIZE: [number, string][] = [
  [8, "about 1.5 cm long"],
  [12, "about 6 cm long"],
  [16, "about 12 cm long and 100 g"],
  [20, "about 25 cm long and 300 g"],
  [24, "about 30 cm long and 600 g"],
  [28, "about 37 cm long and 1 kg"],
  [32, "about 42 cm long and 1.7 kg"],
  [36, "about 47 cm long and 2.6 kg"],
  [40, "about 51 cm long and 3.3 kg"],
];

export function babySize(week: number): string | null {
  let out: string | null = null;
  for (const [w, text] of BABY_SIZE) if (week >= w) out = text;
  return out;
}

export function gestation(lmp: Date, on: Date) {
  const days = Math.floor((on.getTime() - lmp.getTime()) / DAY);
  const week = Math.floor(days / 7);
  return {
    days,
    week,
    day: days - week * 7,
    trimester: (week < 13 ? 1 : week < 28 ? 2 : 3) as 1 | 2 | 3,
  };
}

export type PregnancyItemState = "done" | "now" | "missed" | "later" | "habit";

export function pregnancyItemState(
  item: { kind: PregnancyItemKind; fromWeek: number; toWeek: number },
  week: number,
  done: boolean,
): PregnancyItemState {
  if (item.kind === "habit") return "habit";
  if (done) return "done";
  if (week > item.toWeek) return "missed";
  if (week >= item.fromWeek) return "now";
  return "later";
}

/** Count-to-ten: most babies give ten movements within two hours. */
export const KICK_TARGET = 10;
export const KICK_LIMIT_MINUTES = 120;

export function kickSessionNeedsDoctor(s: { kicks: number; minutes: number }) {
  return s.kicks < KICK_TARGET || s.minutes > KICK_LIMIT_MINUTES;
}

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}

function day(raw: unknown, what: string): Date {
  if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      `Use a valid ${what}.`,
      400,
    );
  }
  const d = new Date(`${raw}T00:00:00Z`);
  if (Number.isNaN(d.getTime()))
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      `Use a valid ${what}.`,
      400,
    );
  return d;
}

/** From `{ lmpDate }` or `{ dueDate }`, the last period and the due date. */
export function readPregnancyDates(
  input: { lmpDate?: unknown; dueDate?: unknown },
  now: Date,
) {
  let lmp: Date;
  if (input.lmpDate) lmp = day(input.lmpDate, "date for your last period");
  else if (input.dueDate)
    lmp = new Date(
      day(input.dueDate, "due date").getTime() - PREGNANCY_DAYS * DAY,
    );
  else
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Enter the first day of your last period or your due date.",
      400,
    );
  const weeks = (now.getTime() - lmp.getTime()) / (7 * DAY);
  if (weeks < 0)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "The last period can't be in the future.",
      400,
    );
  if (weeks > 43)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "That is more than 43 weeks ago. Check the date.",
      400,
    );
  return {
    lmpDate: lmp,
    dueDate: new Date(lmp.getTime() + PREGNANCY_DAYS * DAY),
  };
}

// ── Who the pregnancy is for ───────────────────────────────────────────────

/** `null` = the account holder. A family member's SELF row counts as the holder. */
async function subject(
  db: PrismaClient,
  ownerUserId: string,
  memberId: unknown,
) {
  if (!memberId || memberId === "self")
    return {
      familyMemberId: null as string | null,
      name: null as string | null,
    };
  if (typeof memberId !== "string")
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Unknown family member.",
      400,
    );
  const m = await db.patientFamilyMember.findFirst({
    where: { id: memberId, patientProfile: { userId: ownerUserId } },
    select: { id: true, fullName: true, relationship: true },
  });
  if (!m)
    throw new AuthorizationError("NOT_FOUND", "Family member not found.", 404);
  if (m.relationship === "SELF") return { familyMemberId: null, name: null };
  return { familyMemberId: m.id, name: m.fullName };
}

async function setSafetyFlag(
  db: PrismaClient,
  ownerUserId: string,
  familyMemberId: string | null,
  value: "pregnant" | "breastfeeding" | null,
) {
  const profile = await getHealthProfile(db, ownerUserId, familyMemberId);
  if (profile.sex === "male") return;
  await saveHealthProfile(db, ownerUserId, ownerUserId, familyMemberId, {
    pregnancy: value,
    ...(profile.sex ? {} : { sex: "female" }),
  });
}

// ── Building the page ───────────────────────────────────────────────────────

type PregnancyRow = {
  id: string;
  familyMemberId: string | null;
  lmpDate: Date;
  dueDate: Date;
  checks: { itemKey: string; doneOn: Date | null }[];
  kicks: { id: string; startedAt: Date; minutes: number; kicks: number }[];
};

function loadPregnancy(
  db: PrismaClient,
  where: { id?: string; ownerUserId: string; familyMemberId?: string | null },
): Promise<PregnancyRow | null> {
  return db.pregnancy.findFirst({
    where: { ...where, status: "active" },
    include: {
      checks: true,
      kicks: { orderBy: { startedAt: "desc" }, take: 14 },
    },
  });
}

function buildPregnancy(p: PregnancyRow, now: Date, name: string | null) {
  const g = gestation(p.lmpDate, now);
  const doneOn = new Map(
    p.checks.filter((c) => c.doneOn).map((c) => [c.itemKey, iso(c.doneOn!)]),
  );
  const items = PREGNANCY_SCHEDULE.map((i) => ({
    ...i,
    fromDate: iso(new Date(p.lmpDate.getTime() + i.fromWeek * 7 * DAY)),
    toDate: iso(new Date(p.lmpDate.getTime() + (i.toWeek * 7 + 6) * DAY)),
    doneOn: doneOn.get(i.key) ?? null,
    state: pregnancyItemState(i, g.week, doneOn.has(i.key)),
  }));
  const kicks = p.kicks.map((k) => ({
    id: k.id,
    startedAt: k.startedAt.toISOString(),
    minutes: k.minutes,
    kicks: k.kicks,
    needsDoctor: kickSessionNeedsDoctor(k),
  }));
  const daysLeft = Math.ceil((p.dueDate.getTime() - now.getTime()) / DAY);
  return {
    id: p.id,
    familyMemberId: p.familyMemberId,
    name,
    lmpDate: iso(p.lmpDate),
    dueDate: iso(p.dueDate),
    week: g.week,
    day: g.day,
    trimester: g.trimester,
    daysLeft,
    progress: Math.min(
      100,
      Math.max(0, Math.round((g.days / PREGNANCY_DAYS) * 100)),
    ),
    babySize: babySize(g.week),
    items,
    kicks,
    kickCounterOpen: g.week >= 28,
    counts: {
      done: items.filter((i) => i.state === "done").length,
      now: items.filter((i) => i.state === "now").length,
      missed: items.filter((i) => i.state === "missed").length,
      total: items.filter((i) => i.state !== "habit").length,
    },
    warningSigns: PREGNANCY_WARNING_SIGNS,
  };
}

export type PregnancyView = ReturnType<typeof buildPregnancy>;

/** Active pregnancies the account follows, and the women who could start one. */
export async function listPregnancies(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  const [rows, members] = await Promise.all([
    db.pregnancy.findMany({
      where: { ownerUserId: userId, status: "active" },
      include: {
        checks: true,
        kicks: { orderBy: { startedAt: "desc" }, take: 14 },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.patientFamilyMember.findMany({
      where: {
        patientProfile: { userId },
        relationship: { in: ["SPOUSE", "OTHER"] },
      },
      select: { id: true, fullName: true, sex: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  const names = new Map(members.map((m) => [m.id, m.fullName]));
  return {
    pregnancies: rows.map((p) =>
      buildPregnancy(
        p,
        now,
        p.familyMemberId ? (names.get(p.familyMemberId) ?? null) : null,
      ),
    ),
    /** Who can be picked when starting: "self" plus spouse/other members not marked male. */
    people: [
      { key: "self", name: "Me" },
      ...members
        .filter((m) => m.sex !== "male")
        .map((m) => ({ key: m.id, name: m.fullName })),
    ],
  };
}

export async function startPregnancy(
  db: PrismaClient,
  userId: string,
  input: { member?: unknown; lmpDate?: unknown; dueDate?: unknown },
  now = new Date(),
) {
  const who = await subject(db, userId, input.member);
  const dates = readPregnancyDates(input, now);
  const existing = await db.pregnancy.findFirst({
    where: {
      ownerUserId: userId,
      familyMemberId: who.familyMemberId,
      status: "active",
    },
    select: { id: true },
  });
  if (existing)
    throw new AuthorizationError(
      "CONFLICT",
      "A pregnancy is already being followed for this person.",
      409,
    );
  await db.pregnancy.create({
    data: { ownerUserId: userId, familyMemberId: who.familyMemberId, ...dates },
  });
  // Doctors writing a prescription see the pregnancy without having to ask.
  await setSafetyFlag(db, userId, who.familyMemberId, "pregnant");
  return listPregnancies(db, userId, now);
}

async function ownPregnancy(db: PrismaClient, userId: string, id: string) {
  const p = await db.pregnancy.findFirst({
    where: { id, ownerUserId: userId, status: "active" },
    select: { id: true, familyMemberId: true },
  });
  if (!p)
    throw new AuthorizationError("NOT_FOUND", "Pregnancy not found.", 404);
  return p;
}

/** `{ dueDate }` after a scan moves it, or `{ outcome: "born" | "ended" }` to close it. */
export async function updatePregnancy(
  db: PrismaClient,
  userId: string,
  id: string,
  input: { dueDate?: unknown; outcome?: unknown },
  now = new Date(),
) {
  const p = await ownPregnancy(db, userId, id);
  if (input.outcome !== undefined) {
    if (input.outcome !== "born" && input.outcome !== "ended") {
      throw new AuthorizationError(
        "VALIDATION_ERROR",
        "Choose how the pregnancy ended.",
        400,
      );
    }
    await db.pregnancy.update({
      where: { id: p.id },
      data: { status: "ended", outcome: input.outcome, endedAt: now },
    });
    await setSafetyFlag(
      db,
      userId,
      p.familyMemberId,
      input.outcome === "born" ? "breastfeeding" : null,
    );
  } else if (input.dueDate !== undefined) {
    const dates = readPregnancyDates({ dueDate: input.dueDate }, now);
    await db.pregnancy.update({ where: { id: p.id }, data: dates });
  }
  return listPregnancies(db, userId, now);
}

export async function setPregnancyItem(
  db: PrismaClient,
  userId: string,
  id: string,
  input: { itemKey?: unknown; done?: unknown },
  now = new Date(),
) {
  const key = typeof input.itemKey === "string" ? input.itemKey : "";
  if (!ITEM_KEYS.has(key))
    throw new AuthorizationError("VALIDATION_ERROR", "Unknown item.", 400);
  const p = await ownPregnancy(db, userId, id);
  const doneOn =
    input.done === false ? null : new Date(`${istDateString(now)}T00:00:00Z`);
  await db.pregnancyCheck.upsert({
    where: { pregnancyId_itemKey: { pregnancyId: p.id, itemKey: key } },
    create: { pregnancyId: p.id, itemKey: key, doneOn },
    update: { doneOn },
  });
  return listPregnancies(db, userId, now);
}

/** One kick-count session: `{ kicks, minutes }`. */
export async function addKickCount(
  db: PrismaClient,
  userId: string,
  id: string,
  input: { kicks?: unknown; minutes?: unknown },
  now = new Date(),
) {
  const p = await ownPregnancy(db, userId, id);
  const kicks = Number(input.kicks);
  const minutes = Number(input.minutes);
  if (!Number.isInteger(kicks) || kicks < 0 || kicks > 100)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Kicks should be a number from 0 to 100.",
      400,
    );
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Minutes should be from 1 to 600.",
      400,
    );
  await db.kickCount.create({
    data: {
      pregnancyId: p.id,
      kicks,
      minutes,
      startedAt: new Date(now.getTime() - minutes * 60_000),
    },
  });
  return listPregnancies(db, userId, now);
}

// ── Doctor side ─────────────────────────────────────────────────────────────

/** The active pregnancy for a patient key ("userId" or "userId:memberId") the doctor has seen. */
export async function doctorPregnancy(
  db: PrismaClient,
  doctorUserId: string,
  patientKey: string,
  now = new Date(),
) {
  const [patientUserId, rawMember] = patientKey.split(":");
  if (!patientUserId) return null;
  const doctor = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: { id: true },
  });
  if (!doctor) throw new AuthorizationError("FORBIDDEN", "Doctors only.", 403);
  const who = await subject(db, patientUserId, rawMember || null).catch(
    () => null,
  );
  if (!who) return null;
  const seen = await db.appointment.findFirst({
    where: {
      doctorProfileId: doctor.id,
      patientUserId,
      ...(rawMember ? { familyMemberId: rawMember } : {}),
    },
    select: { id: true },
  });
  if (!seen)
    throw new AuthorizationError("NOT_FOUND", "Patient not found.", 404);
  const p = await loadPregnancy(db, {
    ownerUserId: patientUserId,
    familyMemberId: who.familyMemberId,
  });
  return p ? buildPregnancy(p, now, who.name) : null;
}

// ── Sweep ───────────────────────────────────────────────────────────────────

/**
 * Morning (9–11 am IST): when a check-up, scan, test or vaccine window opens,
 * one gentle notice per pregnancy, each item reminded once.
 */
export async function sendPregnancyReminders(
  db: PrismaClient,
  now = new Date(),
) {
  const istHour = new Date(now.getTime() + 5.5 * 3600_000).getUTCHours();
  if (istHour < 9 || istHour >= 11) return { pregnancyReminders: 0 };
  const rows = await db.pregnancy.findMany({
    where: {
      status: "active",
      dueDate: { gte: new Date(now.getTime() - 21 * DAY) },
    },
    include: { checks: true },
    take: 5000,
  });
  let sent = 0;
  for (const p of rows) {
    const { week } = gestation(p.lmpDate, now);
    const touched = new Set(
      p.checks.filter((c) => c.doneOn || c.remindedAt).map((c) => c.itemKey),
    );
    const opening = PREGNANCY_SCHEDULE.filter(
      (i) =>
        i.kind !== "habit" &&
        week >= i.fromWeek &&
        week <= i.toWeek &&
        !touched.has(i.key),
    );
    if (!opening.length) continue;
    for (const i of opening) {
      await db.pregnancyCheck.upsert({
        where: { pregnancyId_itemKey: { pregnancyId: p.id, itemKey: i.key } },
        create: { pregnancyId: p.id, itemKey: i.key, remindedAt: now },
        update: { remindedAt: now },
      });
    }
    await notifyUser(
      db,
      {
        userId: p.ownerUserId,
        kind: "health",
        title: `Week ${week}: ${opening.length === 1 ? opening[0]!.label : `${opening.length} things to plan`}`,
        body: `${opening.map((i) => i.label).join(", ")}. Talk to your doctor about timing.`,
        href: "/patient/pregnancy",
      },
      { now },
    );
    sent += 1;
  }
  return { pregnancyReminders: sent };
}
