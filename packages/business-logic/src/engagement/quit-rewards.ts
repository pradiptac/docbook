import type { PrismaClient } from "@docbook/database";
import { daysBetween, exAddDays } from "./exercises";

/**
 * Plan N3: what comes after the first weeks of quitting tobacco. Care points
 * at 1, 7, 30 and 90 days, a certificate at 90 days, a line in the monthly
 * family summary and in the year in review, and the person's own answer to
 * "are you still tobacco-free?" at 6 and 12 months. These helpers import
 * nothing from the rest of the quit code, so care points, the family summary
 * and the year in review can use them without import loops.
 */

type DayRow = { day: string; status: string };

const money = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

// ---------------------------------------------------------------------------
// Care points

/** Points for days ticked tobacco-free on a plan, each earned once per plan. */
export const QUIT_POINT_STEPS = [
  { days: 1, reason: "quit1" },
  { days: 7, reason: "quit7" },
  { days: 30, reason: "quit30" },
  { days: 90, reason: "quit90" },
] as const;
export type QuitPointReason = (typeof QUIT_POINT_STEPS)[number]["reason"];

/**
 * Pure: the day of the n-th day ticked tobacco-free on or after the quit
 * date. Only ticked days count here (not the days left blank), so points
 * can't be earned by not opening the app.
 */
export function tickedFreeDay(
  quitDate: string,
  days: DayRow[],
  n: number,
): string | null {
  const free = days
    .filter((d) => d.status === "free" && d.day >= quitDate)
    .map((d) => d.day)
    .sort();
  return free[n - 1] ?? null;
}

/** Care points earned on the person's quit plan since `since` (for syncCarePoints). */
export async function quitEarnings(
  db: PrismaClient,
  userId: string,
  since: Date,
  now: Date,
): Promise<{ reason: QuitPointReason; refId: string; at: Date }[]> {
  const plan = await db.quitPlan.findUnique({
    where: { userId },
    select: { id: true, quitDate: true, attempt: true },
  });
  if (!plan) return [];
  const days = await db.quitDay.findMany({
    where: { userId, attempt: plan.attempt, status: "free" },
    select: { day: true, status: true },
  });
  const out: { reason: QuitPointReason; refId: string; at: Date }[] = [];
  for (const s of QUIT_POINT_STEPS) {
    const d = tickedFreeDay(plan.quitDate, days, s.days);
    if (!d) continue;
    const at = new Date(`${d}T00:00:00+05:30`);
    if (at < since || at > now) continue;
    out.push({ reason: s.reason, refId: `${plan.id}:${s.days}`, at });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Certificate

export const QUIT_CERT_DAYS = 90;

/**
 * Pure: the day the person reached `n` tobacco-free days, counting the way
 * their page does (ticked free, or a past day left blank). Null if not yet.
 */
export function quitDayReached(
  quitDate: string,
  days: DayRow[],
  today: string,
  n: number,
): string | null {
  if (quitDate > today) return null;
  const byDay = new Map(days.map((d) => [d.day, d.status]));
  let count = 0;
  for (let d = quitDate; d <= today; d = exAddDays(d, 1)) {
    const s = byDay.get(d);
    if (s === "free" || (s == null && d < today)) count++;
    if (count === n) return d;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Staying quit at 6 and 12 months

export const STAY_CHECKS = [
  { checkpoint: 6, days: 180, label: "6 months" },
  { checkpoint: 12, days: 365, label: "1 year" },
] as const;
export type StayCheckpoint = (typeof STAY_CHECKS)[number]["checkpoint"];

export const STAY_ANSWERS = ["free", "slips", "using"] as const;
export type StayAnswer = (typeof STAY_ANSWERS)[number];
export const STAY_ANSWER_LABEL: Record<StayAnswer, string> = {
  free: "Still tobacco-free",
  slips: "Mostly, with a few slips",
  using: "Using tobacco again",
};

/**
 * Pure: the check to ask now, if any: the latest of 6 or 12 months that the
 * attempt has reached and the person hasn't answered. An unanswered 6-month
 * check is not asked once 12 months are reached.
 */
export function stayCheckDue(
  plan: { status: string; quitDate: string },
  answered: number[],
  today: string,
): StayCheckpoint | null {
  if (plan.status !== "active" || plan.quitDate > today) return null;
  const since = daysBetween(plan.quitDate, today);
  for (const c of [...STAY_CHECKS].reverse())
    if (since >= c.days)
      return answered.includes(c.checkpoint) ? null : c.checkpoint;
  return null;
}

// ---------------------------------------------------------------------------
// Monthly family summary and year in review

export type QuitSpanFacts = {
  days: number;
  free: number;
  slips: number;
  used: number;
  saved: number;
};

/**
 * Pure: tobacco-free days between `first` and `last` (both included), from
 * the quit date and never past yesterday. Null if the span is before the quit
 * date or empty.
 */
export function quitSpanFacts(
  plan: { quitDate: string; costPerDay: number },
  days: DayRow[],
  first: string,
  last: string,
  today: string,
): QuitSpanFacts | null {
  const from = first > plan.quitDate ? first : plan.quitDate;
  const yesterday = exAddDays(today, -1);
  const to = last < yesterday ? last : yesterday;
  if (from > to) return null;
  const byDay = new Map(days.map((d) => [d.day, d.status]));
  const f: QuitSpanFacts = { days: 0, free: 0, slips: 0, used: 0, saved: 0 };
  for (let d = from; d <= to; d = exAddDays(d, 1)) {
    f.days++;
    const s = byDay.get(d);
    if (s === "slip") f.slips++;
    else if (s === "used") f.used++;
    else f.free++;
  }
  f.saved = f.free * plan.costPerDay;
  return f;
}

/** Pure: the quit line of a caregiver's month summary. Slips are named only if the person allows slip alerts. */
export function quitSummaryLine(f: QuitSpanFacts, showSlips: boolean): string {
  const slips =
    showSlips && f.slips + f.used
      ? `, ${f.slips + f.used} day${f.slips + f.used > 1 ? "s" : ""} with a slip`
      : "";
  const saved = f.saved ? ` (${money(f.saved)} saved)` : "";
  return `Tobacco-free on ${f.free} of ${f.days} days${slips}${saved}.`;
}

/** The person's quit facts for a span (current attempt), for the family summary and year in review. */
export async function quitFactsFor(
  db: PrismaClient,
  userId: string,
  first: string,
  last: string,
  today: string,
): Promise<{
  plan: {
    status: string;
    quitDate: string;
    costPerDay: number;
    attempt: number;
    familyNotes: boolean;
    slipAlerts: boolean;
  };
  facts: QuitSpanFacts;
} | null> {
  const plan = await db.quitPlan.findUnique({
    where: { userId },
    select: {
      status: true,
      quitDate: true,
      costPerDay: true,
      attempt: true,
      familyNotes: true,
      slipAlerts: true,
    },
  });
  if (!plan) return null;
  const days = await db.quitDay.findMany({
    where: { userId, attempt: plan.attempt, day: { gte: first, lte: last } },
    select: { day: true, status: true },
  });
  const facts = quitSpanFacts(plan, days, first, last, today);
  return facts ? { plan, facts } : null;
}

export const quitMoney = money;
