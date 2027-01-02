import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getSystemSetting } from "../settings/service";
import { DEFAULT_WORKOUT_TYPES, parseWorkoutTypes } from "./activity-settings";
import { activityDoctors, restingPulseUp } from "./activity-doctor";
import { dateOnly, istDateString } from "./dates";
import { forgetPhoneItem, phoneHealthView } from "./phone-sync";

/**
 * Health tracker, phase 1: steps, distance, calories and workouts typed by
 * the person, for themselves or a family member. Phone sync (phone-sync.ts)
 * writes the same rows with another source.
 */

const DAY = 86_400_000;
/** How far back a day can be added or changed. */
export const ACTIVITY_BACK_DAYS = 90;
export const ACTIVITY_RANGES = [7, 30, 90] as const;
const SESSIONS_PER_DAY = 20;

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

export type ActivityConfig = { enabled: boolean; /** Phone sync, off unless saved as "true". */ phone: boolean; points: boolean; types: string[]; /** A doctor can set a target only for a patient with a care plan. */ targetNeedsPlan: boolean };

/** Settings → Lab tests and reach. Off unless an admin saved exactly "true". */
export async function getActivityConfig(db: PrismaClient): Promise<ActivityConfig> {
  const [on, points, types, phone, plan] = await Promise.all([
    getSystemSetting(db, "activity.enabled"),
    getSystemSetting(db, "activity.points"),
    getSystemSetting(db, "activity.workout_types"),
    getSystemSetting(db, "activity.phone_sync"),
    getSystemSetting(db, "activity.target_needs_plan"),
  ]);
  const list = parseWorkoutTypes(types.value ?? "");
  return { enabled: on.value === "true", phone: phone.value === "true", points: points.value !== "false", types: list.length ? list : [...DEFAULT_WORKOUT_TYPES], targetNeedsPlan: plan.value === "true" };
}

async function config(db: PrismaClient): Promise<ActivityConfig> {
  const c = await getActivityConfig(db);
  if (!c.enabled) fail("NOT_FOUND", "Not found.", 404);
  return c;
}

/** The account holder (also as their own family row) is `familyMemberId: null`. */
async function person(db: PrismaClient, userId: string, member: unknown) {
  if (member == null || member === "") return { familyMemberId: null, personKey: userId };
  const m = await db.patientFamilyMember.findFirst({
    where: { id: String(member), patientProfile: { userId } },
    select: { id: true, relationship: true },
  });
  if (!m) fail("NOT_FOUND", "Family member not found.", 404);
  return m.relationship === "SELF" ? { familyMemberId: null, personKey: userId } : { familyMemberId: m.id, personKey: m.id };
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
function validDay(raw: unknown, now: Date): string {
  const d = String(raw ?? "");
  const t = ISO.test(d) ? Date.parse(`${d}T00:00:00Z`) : NaN;
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== d) fail("VALIDATION_ERROR", "Choose a date.");
  if (d > istDateString(now)) fail("VALIDATION_ERROR", "Choose today or an earlier day.");
  if (d < istDateString(now, -ACTIVITY_BACK_DAYS)) fail("VALIDATION_ERROR", `Choose a day in the last ${ACTIVITY_BACK_DAYS} days.`);
  return d;
}

function amount(v: unknown, max: number, message: string): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" || typeof v === "string" ? Number(v) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > max) fail("VALIDATION_ERROR", message);
  return n;
}

const PHONE_COUNTS = "Your phone counts this for you. Disconnect it to type this day yourself.";

/** What a connected phone already counted for a day; the next sync would undo a change to it. */
async function countedByPhone(db: PrismaClient, userId: string, personKey: string, date: string) {
  if (personKey !== userId) return null;
  const [row, link] = await Promise.all([
    db.activityDay.findUnique({ where: { personKey_date: { personKey, date: dateOnly(date) } } }),
    db.phoneHealthLink.findUnique({ where: { userId }, select: { kinds: true } }),
  ]);
  if (!row || !link || row.source === "manual") return null;
  const on = (kind: string, value: number | null) => (link.kinds.includes(kind) ? value : null);
  const counted = { steps: on("steps", row.steps), distanceM: on("distance", row.distanceM), calories: on("calories", row.calories) };
  return Object.values(counted).some((v) => v != null) ? { ...counted, source: row.source } : null;
}

/** Saves a day's totals, replacing what was there. */
export async function saveActivityDay(db: PrismaClient, userId: string, raw: Record<string, unknown>, now = new Date()) {
  await config(db);
  const who = await person(db, userId, raw.member);
  const date = validDay(raw.date, now);
  const steps = amount(raw.steps, 100_000, "Steps should be 0 to 100,000.");
  const km = amount(raw.distanceKm, 200, "Distance should be 0 to 200 km.");
  const kcal = amount(raw.calories, 10_000, "Calories should be 0 to 10,000.");
  if (steps == null && km == null && kcal == null) fail("VALIDATION_ERROR", "Enter steps, distance or calories.");
  const data = {
    steps: steps == null ? null : Math.round(steps),
    distanceM: km == null ? null : Math.round(km * 1000),
    calories: kcal == null ? null : Math.round(kcal),
  };
  const phone = await countedByPhone(db, userId, who.personKey, date);
  if (phone && (["steps", "distanceM", "calories"] as const).some((k) => phone[k] != null && phone[k] !== data[k]))
    fail("VALIDATION_ERROR", PHONE_COUNTS);
  const source = phone?.source ?? "manual";
  await db.activityDay.upsert({
    where: { personKey_date: { personKey: who.personKey, date: dateOnly(date) } },
    create: { userId, ...who, date: dateOnly(date), ...data, source },
    update: { ...data, source },
  });
  return { ok: true as const, date };
}

export async function deleteActivityDay(db: PrismaClient, userId: string, raw: { member?: unknown; date?: unknown }) {
  await config(db);
  const who = await person(db, userId, raw.member);
  const date = String(raw.date ?? "");
  if (!ISO.test(date)) fail("VALIDATION_ERROR", "Choose a date.");
  if (await countedByPhone(db, userId, who.personKey, date)) fail("VALIDATION_ERROR", PHONE_COUNTS);
  const where = { userId, personKey: who.personKey, date: dateOnly(date) };
  // Sleep and resting heart rate from the phone stay when only the typed numbers go.
  const kept = await db.activityDay.updateMany({
    where: { ...where, OR: [{ sleepMinutes: { not: null } }, { restingPulse: { not: null } }] },
    data: { steps: null, distanceM: null, calories: null, source: "manual" },
  });
  const r = kept.count ? kept : await db.activityDay.deleteMany({ where });
  if (!r.count) fail("NOT_FOUND", "Nothing saved for that day.", 404);
  return { ok: true as const };
}

export async function addActivitySession(db: PrismaClient, userId: string, raw: Record<string, unknown>, now = new Date()) {
  const cfg = await config(db);
  const who = await person(db, userId, raw.member);
  const date = validDay(raw.date, now);
  const kind = cfg.types.find((t) => t.toLowerCase() === String(raw.kind ?? "").trim().toLowerCase());
  if (!kind) fail("VALIDATION_ERROR", "Choose a workout.");
  const minutes = Number(raw.minutes);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) fail("VALIDATION_ERROR", "Minutes should be 1 to 600.");
  const effort = Number(raw.effort);
  if (![1, 2, 3].includes(effort)) fail("VALIDATION_ERROR", "Choose how hard it was.");
  const same = { personKey: who.personKey, date: dateOnly(date) };
  const day = await db.activitySession.aggregate({ where: same, _count: true, _sum: { minutes: true } });
  if (day._count >= SESSIONS_PER_DAY || (day._sum.minutes ?? 0) + minutes > 1440)
    fail("VALIDATION_ERROR", "That is more than one day can hold. Check the earlier workouts.");
  const s = await db.activitySession.create({
    data: { userId, ...who, date: dateOnly(date), kind, minutes, effort },
    select: { id: true },
  });
  return { id: s.id };
}

export async function deleteActivitySession(db: PrismaClient, userId: string, id: string) {
  await config(db);
  const s = await db.activitySession.findFirst({ where: { id, userId }, select: { externalId: true } });
  if (!s) fail("NOT_FOUND", "Workout not found.", 404);
  await forgetPhoneItem(db, userId, s.externalId);
  await db.activitySession.deleteMany({ where: { id, userId } });
  return { ok: true as const };
}

/* ---------------- Sums ---------------- */

export type ActivityPoint = {
  date: string;
  steps: number | null;
  distanceKm: number | null;
  calories: number | null;
  minutes: number;
  /** Steps, distance or calories came from a phone health app. */
  fromPhone: boolean;
};
export type ActivitySummary = {
  /** Average of the days that have steps. */
  avgSteps: number | null;
  stepDays: number;
  totalMinutes: number;
  /** Days with a workout or steps. */
  activeDays: number;
};

/** Pure: what a run of days adds up to. A day without steps does not pull the average down. */
export function summariseActivity(points: ActivityPoint[]): ActivitySummary {
  const steps = points.map((p) => p.steps).filter((s): s is number => s != null);
  return {
    avgSteps: steps.length ? Math.round(steps.reduce((a, b) => a + b, 0) / steps.length) : null,
    stepDays: steps.length,
    totalMinutes: points.reduce((a, p) => a + p.minutes, 0),
    activeDays: points.filter((p) => p.minutes > 0 || (p.steps ?? 0) > 0).length,
  };
}

/** Pure: a first goal just above what the person already does, never a fixed 10,000. `points` are their last 14 days. */
export function suggestActivityGoals(points: ActivityPoint[]): { steps: number; active: number } {
  const s = summariseActivity(points);
  const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
  return {
    steps: s.stepDays >= 3 ? clamp(Math.round((s.avgSteps! * 1.1) / 500) * 500, 2000, 10_000) : 4000,
    active: s.totalMinutes ? clamp(Math.round(((s.totalMinutes / 2) * 1.1) / 10) * 10, 30, 150) : 60,
  };
}

export async function readActivityDays(db: PrismaClient, personKey: string, from: string, to: string) {
  const range = { personKey, date: { gte: dateOnly(from), lte: dateOnly(to) } };
  const [days, sessions] = await Promise.all([
    db.activityDay.findMany({ where: range }),
    db.activitySession.findMany({ where: range, orderBy: [{ date: "desc" }, { createdAt: "desc" }] }),
  ]);
  const key = (d: Date) => d.toISOString().slice(0, 10);
  const byDay = new Map(days.map((d) => [key(d.date), d]));
  const minutes = new Map<string, number>();
  for (const s of sessions) minutes.set(key(s.date), (minutes.get(key(s.date)) ?? 0) + s.minutes);
  const points: ActivityPoint[] = [];
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += DAY) {
    const date = new Date(t).toISOString().slice(0, 10);
    const d = byDay.get(date);
    points.push({
      date,
      steps: d?.steps ?? null,
      distanceKm: d?.distanceM == null ? null : d.distanceM / 1000,
      calories: d?.calories ?? null,
      minutes: minutes.get(date) ?? 0,
      fromPhone: d != null && d.source !== "manual",
    });
  }
  const night = days.flatMap((d) => [
    ...(d.restingPulse == null ? [] : [{ type: "resting", date: key(d.date), value: d.restingPulse, value2: null }]),
    ...(d.sleepMinutes == null ? [] : [{ type: "sleep", date: key(d.date), value: Math.round(d.sleepMinutes / 6) / 10, value2: null }]),
  ]);
  return {
    points,
    night,
    sessions: sessions.map((s) => ({
      id: s.id,
      date: key(s.date),
      kind: s.kind,
      minutes: s.minutes,
      effort: s.effort,
      fromPhone: s.source !== "manual",
    })),
  };
}

const READING_TYPES = ["bp", "sugar", "weight", "pulse"] as const;

/** The activity page: chosen range, the range before it, workouts and readings on the same days. */
export async function activityView(
  db: PrismaClient,
  userId: string,
  raw: { member?: unknown; days?: unknown } = {},
  now = new Date(),
) {
  const cfg = await config(db);
  const who = await person(db, userId, raw.member);
  const days = ACTIVITY_RANGES.find((r) => r === Number(raw.days)) ?? 7;
  const today = istDateString(now);
  const from = istDateString(now, -(days - 1));
  // Two weeks are always read: the suggested goal needs them.
  const first = istDateString(now, -Math.max(2 * days - 1, 13));
  const [all, readings, family, saved, heart, phone, doctors, restingUp] = await Promise.all([
    readActivityDays(db, who.personKey, first, today),
    db.vitalReading.findMany({
      where: {
        ownerUserId: userId,
        ...(who.familyMemberId
          ? { familyMemberId: who.familyMemberId }
          : { OR: [{ familyMemberId: null }, { familyMemberId: { in: await selfRows(db, userId) } }] }),
        type: { in: [...READING_TYPES] },
        takenAt: { gte: new Date(Date.parse(`${from}T00:00:00Z`) - 330 * 60_000) },
      },
      orderBy: { takenAt: "asc" },
      take: 1000,
      select: { type: true, value: true, value2: true, takenAt: true },
    }),
    db.patientFamilyMember.findMany({
      where: { patientProfile: { userId }, relationship: { not: "SELF" } },
      orderBy: { createdAt: "asc" },
      select: { id: true, fullName: true },
    }),
    db.activityDay.findMany({
      where: { personKey: who.personKey, date: { gte: dateOnly(istDateString(now, -ACTIVITY_BACK_DAYS)) } },
      select: { date: true, steps: true, distanceM: true, calories: true },
    }),
    who.familyMemberId
      ? []
      : db.heartRateHour.groupBy({
          by: ["date"],
          where: { userId, date: { gte: dateOnly(from) } },
          _min: { low: true },
          _max: { high: true },
          orderBy: { date: "asc" },
        }),
    who.familyMemberId ? null : phoneHealthView(db, userId),
    who.familyMemberId ? null : activityDoctors(db, userId),
    who.familyMemberId ? false : restingPulseUp(db, userId, now),
  ]);
  const points = all.points.filter((p) => p.date >= from);
  const before = all.points.filter((p) => p.date >= istDateString(now, -(2 * days - 1)) && p.date < from);
  return {
    days,
    from,
    today,
    member: who.familyMemberId,
    people: family.map((m) => ({ id: m.id, name: m.fullName })),
    workoutTypes: cfg.types,
    todayPoint: points.at(-1)!,
    points,
    summary: summariseActivity(points),
    before: summariseActivity(before),
    sessions: all.sessions.filter((s) => s.date >= from),
    /** Readings, and from the phone: heart (highest and lowest of the day), resting and sleep (hours). */
    readings: [
      ...readings.map((r) => ({ type: r.type, date: istDateString(r.takenAt), value: r.value, value2: r.value2 })),
      ...all.night.filter((r) => r.date >= from),
      ...heart.map((h) => ({ type: "heart", date: h.date.toISOString().slice(0, 10), value: h._max.high!, value2: h._min.low })),
    ],
    /** Phone sync, for the account holder's own page. */
    phone,
    /** Doctors the account holder has seen: sharing, and the target each set. Null for a family member. */
    doctors,
    /** This week's resting heart rate is clearly above the person's usual. */
    restingUp,
    firstDay: istDateString(now, -ACTIVITY_BACK_DAYS),
    /** Every day that can still be changed, so the form can start from what is there. */
    saved: saved.map((d) => ({
      date: d.date.toISOString().slice(0, 10),
      steps: d.steps,
      distanceKm: d.distanceM == null ? null : d.distanceM / 1000,
      calories: d.calories,
    })),
    /** Goals belong to the account holder. */
    suggested: who.familyMemberId ? null : suggestActivityGoals(all.points.slice(-14)),
  };
}
export type ActivityView = Awaited<ReturnType<typeof activityView>>;

async function selfRows(db: PrismaClient, userId: string): Promise<string[]> {
  const rows = await db.patientFamilyMember.findMany({
    where: { patientProfile: { userId }, relationship: "SELF" },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

/** For goals: the account holder's own steps and active minutes since a day. */
export async function ownActivitySince(db: PrismaClient, userId: string, from: string, to: string): Promise<ActivityPoint[]> {
  return (await readActivityDays(db, userId, from, to)).points;
}
