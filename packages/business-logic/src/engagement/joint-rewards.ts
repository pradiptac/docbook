import type { PrismaClient } from "@docbook/database";
import { checkinWeekStart } from "./daily-checkin";
import { dayLabel, exAddDays, exIstDay } from "./exercises";
import {
  JT_AREA_LIST,
  JT_HARD,
  JT_RED_FLAGS,
  JT_WORSE,
  jtPainBand,
  type JtBand,
  type JtRedFlag,
  type JtStiffness,
  type JtWalk,
} from "./joints";

/**
 * Plan R3: rewards and family for Easy joints. Care points for a week with
 * the exercises ticked on 4 days and for a week with pain noted on 5 days, a
 * line in the monthly family summary (days noted and exercised, in words;
 * the pain numbers only if the person shares them with family), the year in
 * review and a printable 30-day pain diary to take to the doctor.
 */

export type JointPointReason = "jointWeek" | "jointDiary";

/** A Monday-to-Sunday week with the exercises ticked on at least this many days earns points. */
export const JOINT_EXERCISE_DAYS = 4;
/** A Monday-to-Sunday week with pain noted on at least this many days earns points. */
export const JOINT_DIARY_DAYS = 5;

/** Pure: Monday starts of finished weeks (ended before `today`) with at least `min` of the days. */
export function jointWeeksWith(
  days: string[],
  min: number,
  today: string,
): string[] {
  const byWeek = new Map<string, Set<string>>();
  for (const d of days) {
    const w = checkinWeekStart(d);
    byWeek.set(w, (byWeek.get(w) ?? new Set()).add(d));
  }
  return [...byWeek.entries()]
    .filter(([w, s]) => s.size >= min && exAddDays(w, 6) < today)
    .map(([w]) => w)
    .sort();
}

/** Pure: finished weeks with the exercises ticked on at least 4 days. */
export const jointExerciseWeeks = (days: string[], today: string) =>
  jointWeeksWith(days, JOINT_EXERCISE_DAYS, today);

/** Pure: finished weeks with pain noted on at least 5 days. */
export const jointDiaryWeeks = (days: string[], today: string) =>
  jointWeeksWith(days, JOINT_DIARY_DAYS, today);

/** Care points earned on Easy joints since `since` (for syncCarePoints). */
export async function jointEarnings(
  db: PrismaClient,
  userId: string,
  since: Date,
  now: Date,
): Promise<{ reason: JointPointReason; refId: string; at: Date }[]> {
  const plan = await db.jointPlan.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!plan) return [];
  const today = exIstDay(now);
  const sinceDay = exAddDays(exIstDay(since), -7);
  const rows = await db.jointDay.findMany({
    where: { userId, day: { gte: sinceDay, lt: today } },
    select: { day: true, pain: true, exercised: true },
  });
  const out: { reason: JointPointReason; refId: string; at: Date }[] = [];
  const push = (reason: JointPointReason, prefix: string, weeks: string[]) => {
    for (const w of weeks) {
      const at = new Date(`${exAddDays(w, 6)}T12:00:00+05:30`);
      if (at >= since && at <= now)
        out.push({ reason, refId: `${prefix}:${plan.id}:${w}`, at });
    }
  };
  push(
    "jointWeek",
    "jw",
    jointExerciseWeeks(
      rows.filter((r) => r.exercised).map((r) => r.day),
      today,
    ),
  );
  push(
    "jointDiary",
    "jd",
    jointDiaryWeeks(
      rows.filter((r) => r.pain != null).map((r) => r.day),
      today,
    ),
  );
  return out;
}

// ---------------------------------------------------------------------------
// Family summary and year in review

export type JointFacts = {
  /** Days with a pain note. */
  daysNoted: number;
  exerciseDays: number;
  flareDays: number;
  /** Average pain of the noted days, one decimal. */
  avgPain: number | null;
  /** Pain 0-3, 4-6 and 7-10. */
  easyDays: number;
  someDays: number;
  hardDays: number;
  /** Days with a warning sign ticked. */
  warningDays: number;
};

type FactRow = {
  pain: number | null;
  exercised: boolean;
  flare: boolean;
  warnings: string[];
};

const one = (x: number) => Math.round(x * 10) / 10;

/** Pure: the facts for a set of joint days. */
export function jointFactsOf(rows: FactRow[]): JointFacts {
  const pains = rows.map((r) => r.pain).filter((p): p is number => p != null);
  return {
    daysNoted: pains.length,
    exerciseDays: rows.filter((r) => r.exercised).length,
    flareDays: rows.filter((r) => r.flare).length,
    avgPain: pains.length
      ? one(pains.reduce((s, p) => s + p, 0) / pains.length)
      : null,
    easyDays: pains.filter((p) => p <= 3).length,
    someDays: pains.filter((p) => p > 3 && p < JT_HARD).length,
    hardDays: pains.filter((p) => p >= JT_HARD).length,
    warningDays: rows.filter((r) => r.warnings.length > 0).length,
  };
}

/** Joint days between `from` and `to` (inclusive IST days) for a person using Easy joints. */
export async function jointFactsFor(
  db: PrismaClient,
  userId: string,
  from: string,
  to: string,
) {
  const plan = await db.jointPlan.findUnique({ where: { userId } });
  if (!plan) return null;
  const rows = await db.jointDay.findMany({
    where: { userId, day: { gte: from, lte: to } },
    select: { pain: true, exercised: true, flare: true, warnings: true },
  });
  return { plan, facts: jointFactsOf(rows) };
}

/** Pure: how the noted days went, in words. */
export function jointDaysWord(f: JointFacts): string | null {
  if (!f.daysNoted) return null;
  if (f.easyDays * 2 > f.daysNoted) return "mostly easy days";
  if (f.hardDays >= 3) return "several hard days";
  return "some pain on most days";
}

const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`;

/**
 * Pure: the Easy joints sentence in a caregiver's monthly summary, or null.
 * It always gives the days noted and exercised and how the days went in
 * words; pain numbers (average, hard and flare days) only with `detailed`,
 * when the person shares them.
 */
export function jointSummaryLine(
  f: JointFacts,
  detailed: boolean,
): string | null {
  if (!f.daysNoted && !f.exerciseDays) return null;
  let line: string;
  if (!f.daysNoted) line = `Did the joint exercises on ${days(f.exerciseDays)}`;
  else {
    line = `Noted joint pain on ${days(f.daysNoted)}`;
    if (f.exerciseDays)
      line += ` and did the exercises on ${days(f.exerciseDays)}`;
    line += `: ${jointDaysWord(f)}`;
  }
  if (detailed && f.daysNoted) {
    const nums = [
      f.avgPain != null ? `average pain ${f.avgPain} of 10` : null,
      `${f.hardDays} hard day${f.hardDays === 1 ? "" : "s"}`,
      f.flareDays
        ? `${f.flareDays} flare day${f.flareDays === 1 ? "" : "s"}`
        : null,
    ].filter(Boolean);
    line += `; ${nums.join(", ")}`;
  }
  return `${line}.`;
}

// ---------------------------------------------------------------------------
// Printable diary

export const JOINT_DIARY_DAYS_LOG = 30;

/** The printable 30-day pain diary: a row per noted day (newest first), a summary, the joints and the doctor's review. */
export async function jointDiary(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  const today = exIstDay(now);
  const from = exAddDays(today, -(JOINT_DIARY_DAYS_LOG - 1));
  const [person, plan] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    db.jointPlan.findUnique({ where: { userId } }),
  ]);
  if (!plan) return null;
  const [rows, doctor] = await Promise.all([
    db.jointDay.findMany({
      where: { userId, day: { gte: from, lte: today } },
      orderBy: { day: "desc" },
    }),
    plan.startedByDoctorId
      ? db.doctorProfile.findUnique({
          where: { id: plan.startedByDoctorId },
          select: { displayName: true, user: { select: { name: true } } },
        })
      : null,
  ]);
  const facts = jointFactsOf(rows);
  return {
    name: person?.name ?? null,
    active: plan.status === "active",
    areas: JT_AREA_LIST.filter((a) => plan.areas.includes(a.key)),
    worse: JT_WORSE.filter((w) => plan.worseWith.includes(w.key)),
    redFlags: JT_RED_FLAGS,
    startedBy: doctor
      ? doctor.displayName?.trim() || doctor.user.name || null
      : null,
    reviewLabel:
      plan.status === "active" && plan.reviewDay && plan.reviewDay >= today
        ? dayLabel(plan.reviewDay)
        : null,
    fromLabel: dayLabel(from),
    toLabel: dayLabel(today),
    summary: {
      ...facts,
      avgBand: jtPainBand(
        facts.avgPain == null ? null : Math.round(facts.avgPain),
      ),
    },
    days: rows.map((r) => ({
      day: r.day,
      label: dayLabel(r.day),
      pain: r.pain,
      band: jtPainBand(r.pain) as JtBand | null,
      stiffness: r.stiffness as JtStiffness | null,
      walk: r.walk as JtWalk | null,
      exercised: r.exercised,
      flare: r.flare,
      warnings: r.warnings as JtRedFlag[],
    })),
  };
}

export type JointDiary = NonNullable<Awaited<ReturnType<typeof jointDiary>>>;
