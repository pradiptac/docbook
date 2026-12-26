import type { PrismaClient } from "@docbook/database";
import { goodCheckinWeeks } from "./daily-checkin";
import { dayLabel, exAddDays, exIstDay } from "./exercises";

/**
 * Plan P3: rewards and family for Calm mind. Care points for a full week of
 * mood notes and for each two-week check, a line in the monthly family
 * summary (only the number of days noted, unless the person shares how they
 * are doing with family), the year in review and a printable sleep diary.
 */

export type MindPointReason = "mindWeek" | "mindCheck";

/** Two-week checks earn at most once every 13 days. */
export const MIND_CHECK_POINT_GAP = 13;

/** Pure: which check days earn points, at most one every 13 days. */
export function mindCheckPointDays(days: string[]) {
  const out: string[] = [];
  for (const d of [...days].sort())
    if (
      !out.length ||
      d >= exAddDays(out[out.length - 1]!, MIND_CHECK_POINT_GAP)
    )
      out.push(d);
  return out;
}

/** Care points earned on Calm mind since `since` (for syncCarePoints). */
export async function mindEarnings(
  db: PrismaClient,
  userId: string,
  since: Date,
  now: Date,
): Promise<{ reason: MindPointReason; refId: string; at: Date }[]> {
  const plan = await db.mindPlan.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!plan) return [];
  const sinceDay = exAddDays(exIstDay(since), -7);
  const today = exIstDay(now);
  const [days, checks] = await Promise.all([
    db.mindDay.findMany({
      where: { userId, day: { gte: sinceDay } },
      select: { day: true },
    }),
    // All checks, so the 13-day gap is measured from earlier checks too.
    db.mindCheck.findMany({ where: { userId }, select: { day: true } }),
  ]);
  const out: { reason: MindPointReason; refId: string; at: Date }[] = [];
  // A Monday-to-Sunday week with mood noted on at least six days.
  for (const w of goodCheckinWeeks(
    days.map((d) => d.day),
    today,
  )) {
    const at = new Date(`${exAddDays(w, 6)}T12:00:00+05:30`);
    if (at >= since && at <= now)
      out.push({ reason: "mindWeek", refId: `mw:${plan.id}:${w}`, at });
  }
  for (const d of mindCheckPointDays(checks.map((c) => c.day))) {
    const at = new Date(`${d}T12:00:00+05:30`);
    if (at >= since && at <= now)
      out.push({ reason: "mindCheck", refId: `mc:${plan.id}:${d}`, at });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Family summary and year in review

export type MindFacts = {
  logged: number;
  good: number;
  low: number;
  sleepAvg: number | null;
  checks: number;
};

/** Mood days between `from` and `to` (inclusive) for a person using Calm mind. */
export async function mindFactsFor(
  db: PrismaClient,
  userId: string,
  from: string,
  to: string,
) {
  const plan = await db.mindPlan.findUnique({
    where: { userId },
    select: { familyAlerts: true, shareFamily: true },
  });
  if (!plan) return null;
  const [days, checks] = await Promise.all([
    db.mindDay.findMany({
      where: { userId, day: { gte: from, lte: to } },
      select: { mood: true, sleepMinutes: true },
    }),
    db.mindCheck.count({ where: { userId, day: { gte: from, lte: to } } }),
  ]);
  const nights = days.filter((d) => d.sleepMinutes != null);
  const facts: MindFacts = {
    logged: days.length,
    good: days.filter((d) => d.mood >= 4).length,
    low: days.filter((d) => d.mood <= 2).length,
    sleepAvg: nights.length
      ? Math.round(
          nights.reduce((s, d) => s + d.sleepMinutes!, 0) / nights.length,
        )
      : null,
    checks,
  };
  return { plan, facts };
}

/** "7 h 30 min". */
function hours(mins: number) {
  const m = mins % 60;
  return `${Math.floor(mins / 60)} h${m ? ` ${m} min` : ""}`;
}

/**
 * Pure: the Calm mind sentence in a caregiver's monthly summary, or null.
 * Without `detailed` it says only how many days were noted, never the mood.
 */
export function mindSummaryLine(
  f: MindFacts,
  detailed: boolean,
): string | null {
  if (!f.logged) return null;
  const days = `${f.logged} day${f.logged === 1 ? "" : "s"}`;
  if (!detailed) return `Kept a mood and sleep diary on ${days}.`;
  const parts = [`${f.good} good`, `${f.low} low`];
  return `Noted their mood on ${days}: ${parts.join(", ")}${
    f.sleepAvg != null ? `; slept about ${hours(f.sleepAvg)} a night` : ""
  }.`;
}

// ---------------------------------------------------------------------------
// Sleep diary

export const MIND_DIARY_DAYS = 28;

/** The printable sleep diary: the last 4 weeks of sleep and mood, newest first, with weekly averages. */
export async function mindSleepDiary(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  const today = exIstDay(now);
  const from = exAddDays(today, -(MIND_DIARY_DAYS - 1));
  const [person, plan, days] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    db.mindPlan.findUnique({ where: { userId }, select: { id: true } }),
    db.mindDay.findMany({
      where: { userId, day: { gte: from, lte: today } },
      select: {
        day: true,
        mood: true,
        bedtime: true,
        wakeTime: true,
        sleepMinutes: true,
        rested: true,
      },
    }),
  ]);
  if (!plan) return null;
  const byDay = new Map(days.map((d) => [d.day, d]));
  const weeks = Array.from({ length: MIND_DIARY_DAYS / 7 }, (_, w) => {
    const end = exAddDays(today, -7 * w);
    const start = exAddDays(end, -6);
    const rows = Array.from({ length: 7 }, (_, i) => {
      const day = exAddDays(end, -i);
      const r = byDay.get(day);
      return {
        day,
        label: dayLabel(day),
        bedtime: r?.bedtime ?? null,
        wakeTime: r?.wakeTime ?? null,
        sleepMinutes: r?.sleepMinutes ?? null,
        rested: (r?.rested ?? null) as "tired" | "okay" | "fresh" | null,
        mood: (r?.mood ?? null) as 1 | 2 | 3 | 4 | 5 | null,
      };
    });
    const nights = rows.filter((r) => r.sleepMinutes != null);
    return {
      fromLabel: dayLabel(start),
      toLabel: dayLabel(end),
      rows,
      sleepAvg: nights.length
        ? Math.round(
            nights.reduce((s, r) => s + r.sleepMinutes!, 0) / nights.length,
          )
        : null,
      nights: nights.length,
    };
  });
  return {
    name: person?.name ?? null,
    fromLabel: dayLabel(from),
    toLabel: dayLabel(today),
    weeks,
    noted: days.length,
  };
}

export type MindSleepDiary = NonNullable<
  Awaited<ReturnType<typeof mindSleepDiary>>
>;
