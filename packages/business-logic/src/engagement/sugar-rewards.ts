import type { PrismaClient } from "@docbook/database";
import { checkinWeekStart } from "./daily-checkin";
import { dayLabel, exAddDays, exIstDay } from "./exercises";
import {
  rateReadings,
  sugarReadingsOf,
  type SgLevel,
  type SugarTargets,
} from "./sugar";

/**
 * Plan Q3: rewards and family for Steady sugar. Care points for a week of
 * steady logging and for each HbA1c recorded, a line in the monthly family
 * summary (how many readings and the share in range; the numbers only if
 * the person shares them with family), the year in review and a printable
 * 30-day log to take to the doctor.
 */

export type SugarPointReason = "sugarWeek" | "sugarA1c";

/** A Monday-to-Sunday week with readings on at least this many days earns points. */
export const SUGAR_WEEK_DAYS = 5;
/** HbA1c results earn at most once every this many days. */
export const SUGAR_A1C_POINT_GAP = 80;

/** Pure: Monday starts of finished weeks with readings on at least 5 days. */
export function steadySugarWeeks(days: string[], today: string): string[] {
  const byWeek = new Map<string, Set<string>>();
  for (const d of days) {
    const w = checkinWeekStart(d);
    byWeek.set(w, (byWeek.get(w) ?? new Set()).add(d));
  }
  return [...byWeek.entries()]
    .filter(([w, s]) => s.size >= SUGAR_WEEK_DAYS && exAddDays(w, 6) < today)
    .map(([w]) => w)
    .sort();
}

/** Pure: which HbA1c test days earn points, at most one every 80 days. */
export function a1cPointDays(days: string[]) {
  const out: string[] = [];
  for (const d of [...new Set(days)].sort())
    if (
      !out.length ||
      d >= exAddDays(out[out.length - 1]!, SUGAR_A1C_POINT_GAP)
    )
      out.push(d);
  return out;
}

const a1cDay = (d: Date) => d.toISOString().slice(0, 10);

/** Pure: a reading counts toward a week only if logged at the time, not back-dated or set ahead. */
export function honestReading(takenAt: Date, createdAt: Date) {
  const lag = createdAt.getTime() - takenAt.getTime();
  return lag >= -5 * 60_000 && lag <= 2 * 86_400_000;
}

/** Pure: an HbA1c result earns only if the test was taken in the 30 days before it was recorded. */
export function honestA1c(takenOn: Date, createdAt: Date) {
  const day = a1cDay(takenOn);
  return day <= a1cDay(createdAt) && day >= a1cDay(new Date(createdAt.getTime() - 30 * 86_400_000));
}

/** Care points earned on Steady sugar since `since` (for syncCarePoints). */
export async function sugarEarnings(
  db: PrismaClient,
  userId: string,
  since: Date,
  now: Date,
): Promise<{ reason: SugarPointReason; refId: string; at: Date }[]> {
  const plan = await db.sugarPlan.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!plan) return [];
  const today = exIstDay(now);
  const sinceDay = exAddDays(exIstDay(since), -7);
  const [readings, a1cs] = await Promise.all([
    db.vitalReading.findMany({
      where: {
        ownerUserId: userId,
        familyMemberId: null,
        type: { in: ["sugar", "bp"] },
        takenAt: { gte: new Date(`${sinceDay}T00:00:00+05:30`) },
      },
      select: { takenAt: true, createdAt: true },
    }),
    // All results, so the 80-day gap is measured from earlier tests too.
    db.labValue.findMany({
      where: { ownerUserId: userId, familyMemberId: null, test: "hba1c" },
      select: { takenOn: true, createdAt: true },
    }),
  ]);
  const out: { reason: SugarPointReason; refId: string; at: Date }[] = [];
  for (const w of steadySugarWeeks(
    readings
      .filter((r) => honestReading(r.takenAt, r.createdAt))
      .map((r) => exIstDay(r.takenAt)),
    today,
  )) {
    const at = new Date(`${exAddDays(w, 6)}T12:00:00+05:30`);
    if (at >= since && at <= now)
      out.push({ reason: "sugarWeek", refId: `sw:${plan.id}:${w}`, at });
  }
  const recorded = new Map<string, Date>();
  for (const a of a1cs) {
    // Old reports added in bulk do not earn: only tests recorded within 30 days of being taken.
    if (!honestA1c(a.takenOn, a.createdAt)) continue;
    const d = a1cDay(a.takenOn);
    const prev = recorded.get(d);
    if (!prev || a.createdAt < prev) recorded.set(d, a.createdAt);
  }
  for (const d of a1cPointDays([...recorded.keys()])) {
    // Earned when the result was recorded, so an older report added today still counts.
    const at = recorded.get(d)!;
    if (at >= since && at <= now)
      out.push({ reason: "sugarA1c", refId: `sa:${plan.id}:${d}`, at });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Family summary and year in review

export type SugarFacts = {
  readings: number;
  days: number;
  sugar: number;
  sugarIn: number;
  bp: number;
  bpIn: number;
  lows: number;
  fastingAvg: number | null;
  bpAvg: { sys: number; dia: number } | null;
  a1c: number | null;
  a1cTests: number;
};

/** IST day range as instants: from the start of `from` to the last moment of `to`. */
const dayRange = (from: string, to: string): [Date, Date] => [
  new Date(`${from}T00:00:00+05:30`),
  new Date(new Date(`${exAddDays(to, 1)}T00:00:00+05:30`).getTime() - 1),
];

const avg = (xs: number[]) =>
  xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null;
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);

const targetsOf = (p: SugarTargets): SugarTargets => ({
  fastingLow: p.fastingLow,
  fastingHigh: p.fastingHigh,
  afterMealHigh: p.afterMealHigh,
  sysHigh: p.sysHigh,
  diaHigh: p.diaHigh,
});

/** Sugar and BP readings between `from` and `to` (inclusive) for a person using Steady sugar. */
export async function sugarFactsFor(
  db: PrismaClient,
  userId: string,
  from: string,
  to: string,
) {
  const plan = await db.sugarPlan.findUnique({ where: { userId } });
  if (!plan) return null;
  const [rows, a1cs] = await Promise.all([
    sugarReadingsOf(db, userId, ...dayRange(from, to)),
    db.labValue.findMany({
      where: {
        ownerUserId: userId,
        familyMemberId: null,
        test: "hba1c",
        takenOn: {
          gte: new Date(`${from}T00:00:00Z`),
          lte: new Date(`${to}T00:00:00Z`),
        },
      },
      orderBy: { takenOn: "desc" },
      select: { value: true },
    }),
  ]);
  const rated = rateReadings(rows, targetsOf(plan));
  const sugar = rated.filter((r) => r.type === "sugar");
  const bp = rated.filter((r) => r.type === "bp");
  const facts: SugarFacts = {
    readings: rated.length,
    days: new Set(rated.map((r) => r.day)).size,
    sugar: sugar.length,
    sugarIn: sugar.filter((r) => r.level === "in").length,
    bp: bp.length,
    bpIn: bp.filter((r) => r.level === "in").length,
    lows: sugar.filter((r) => r.level === "low").length,
    fastingAvg: avg(
      sugar.filter((r) => r.context === "fasting").map((r) => r.value),
    ),
    bpAvg: bp.length
      ? {
          sys: avg(bp.map((r) => r.value))!,
          dia: avg(bp.map((r) => r.value2 ?? 0))!,
        }
      : null,
    a1c: a1cs[0]?.value ?? null,
    a1cTests: a1cs.length,
  };
  return { plan, facts };
}

/**
 * Pure: the Steady sugar sentence in a caregiver's monthly summary, or null.
 * It always gives the share of readings in range; values (averages, HbA1c,
 * lows) only with `detailed`, when the person shares their numbers.
 */
export function sugarSummaryLine(
  f: SugarFacts,
  detailed: boolean,
): string | null {
  if (!f.readings) return null;
  const head = `Logged ${f.readings} sugar and BP reading${f.readings === 1 ? "" : "s"} on ${f.days} day${f.days === 1 ? "" : "s"}`;
  const shares = [
    f.sugar ? `${pct(f.sugarIn, f.sugar)}% of sugar readings` : null,
    f.bp ? `${pct(f.bpIn, f.bp)}% of BP readings` : null,
  ].filter(Boolean);
  let line = `${head}: ${shares.join(" and ")} in range`;
  if (detailed) {
    const nums = [
      f.fastingAvg != null
        ? `average fasting sugar ${f.fastingAvg} mg/dL`
        : null,
      f.bpAvg ? `average BP ${f.bpAvg.sys}/${f.bpAvg.dia}` : null,
      f.lows ? `${f.lows} low sugar${f.lows === 1 ? "" : "s"}` : null,
      f.a1c != null ? `HbA1c ${f.a1c}%` : null,
    ].filter(Boolean);
    if (nums.length) line += `; ${nums.join(", ")}`;
  }
  return `${line}.`;
}

// ---------------------------------------------------------------------------
// Printable log

export const SUGAR_LOG_DAYS = 30;

const istTime = (d: Date) =>
  new Date(d.getTime() + 5.5 * 3_600_000).toISOString().slice(11, 16);

/** The printable 30-day log: readings by day (newest first), a summary, targets and recent HbA1c results. */
export async function sugarLog(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  const today = exIstDay(now);
  const from = exAddDays(today, -(SUGAR_LOG_DAYS - 1));
  const [person, plan] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    db.sugarPlan.findUnique({ where: { userId } }),
  ]);
  if (!plan) return null;
  const [rows, a1cs, doctor] = await Promise.all([
    sugarReadingsOf(db, userId, ...dayRange(from, today)),
    db.labValue.findMany({
      where: { ownerUserId: userId, familyMemberId: null, test: "hba1c" },
      orderBy: { takenOn: "desc" },
      take: 4,
      select: { value: true, takenOn: true },
    }),
    plan.targetsByDoctorId
      ? db.doctorProfile.findUnique({
          where: { id: plan.targetsByDoctorId },
          select: { displayName: true, user: { select: { name: true } } },
        })
      : null,
  ]);
  const rated = rateReadings(rows, targetsOf(plan)).sort(
    (a, b) => b.takenAt.getTime() - a.takenAt.getTime(),
  );
  const byDay = new Map<string, typeof rated>();
  for (const r of rated) byDay.set(r.day, [...(byDay.get(r.day) ?? []), r]);
  const days = [...byDay.entries()].map(([day, rs]) => ({
    day,
    label: dayLabel(day),
    readings: rs.map((r) => ({
      id: r.id,
      time: istTime(r.takenAt),
      type: r.type,
      value: r.value,
      value2: r.value2,
      context: r.context,
      level: r.level as SgLevel,
    })),
  }));
  const sugar = rated.filter((r) => r.type === "sugar");
  const bp = rated.filter((r) => r.type === "bp");
  const ctxAvg = (c: string) =>
    avg(sugar.filter((r) => r.context === c).map((r) => r.value));
  return {
    name: person?.name ?? null,
    conditions: plan.conditions,
    lowRisk: plan.lowRisk,
    targets: targetsOf(plan),
    targetsBy: doctor
      ? doctor.displayName?.trim() || doctor.user.name || "Your doctor"
      : null,
    fromLabel: dayLabel(from),
    toLabel: dayLabel(today),
    days,
    summary: {
      readings: rated.length,
      daysLogged: days.length,
      sugar: sugar.length,
      sugarInPct: pct(
        sugar.filter((r) => r.level === "in").length,
        sugar.length,
      ),
      bp: bp.length,
      bpInPct: pct(bp.filter((r) => r.level === "in").length, bp.length),
      lows: sugar.filter((r) => r.level === "low").length,
      fastingAvg: ctxAvg("fasting"),
      afterMealAvg: ctxAvg("after_meal"),
      bpAvg: bp.length
        ? `${avg(bp.map((r) => r.value))}/${avg(bp.map((r) => r.value2 ?? 0))}`
        : null,
    },
    a1c: a1cs.map((a) => ({
      value: a.value,
      label: dayLabel(a1cDay(a.takenOn)),
    })),
  };
}

export type SugarLog = NonNullable<Awaited<ReturnType<typeof sugarLog>>>;
