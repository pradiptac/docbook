import type { PrismaClient } from "@docbook/database";
import { goodCheckinWeeks } from "./daily-checkin";
import { dayLabel, exAddDays } from "./exercises";
import { BREATHE_ZONE_TEXT, peakFlowZones } from "./breathe";
import { BREATHE_CONDITION_LABEL, BREATHE_INHALER_LABEL } from "./breathe-care";
import type { BreatheCondition, BreatheInhaler } from "./breathe";

/**
 * Plan O3: rewards and family for the breathing companion. Care points for
 * a full week of breathing checks and for each monthly control check, a
 * line in the monthly family summary (when the person shares with family),
 * the year in review, the printable action plan card and the breathing
 * lines on the emergency card.
 */

export type BreathePointReason = "breatheWeek" | "breatheCheck";

/** Care points earned on the breathing plan since `since` (for syncCarePoints). */
export async function breatheEarnings(
  db: PrismaClient,
  userId: string,
  since: Date,
  now: Date,
): Promise<{ reason: BreathePointReason; refId: string; at: Date }[]> {
  const plan = await db.breathePlan.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!plan) return [];
  const sinceDay = exAddDays(
    new Date(since.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10),
    -7,
  );
  const today = new Date(now.getTime() + 5.5 * 3_600_000)
    .toISOString()
    .slice(0, 10);
  const [days, checks] = await Promise.all([
    db.breatheDay.findMany({
      where: { userId, day: { gte: sinceDay } },
      select: { day: true },
    }),
    db.breatheControlCheck.findMany({
      where: { userId, day: { gte: sinceDay } },
      select: { month: true, day: true },
    }),
  ]);
  const out: { reason: BreathePointReason; refId: string; at: Date }[] = [];
  // A Monday-to-Sunday week with breathing noted on at least six days.
  for (const w of goodCheckinWeeks(
    days.map((d) => d.day),
    today,
  )) {
    const at = new Date(`${exAddDays(w, 6)}T12:00:00+05:30`);
    if (at >= since && at <= now)
      out.push({ reason: "breatheWeek", refId: `bw:${plan.id}:${w}`, at });
  }
  // Each month's control check, once.
  for (const c of checks) {
    const at = new Date(`${c.day}T12:00:00+05:30`);
    if (at >= since && at <= now)
      out.push({
        reason: "breatheCheck",
        refId: `bc:${plan.id}:${c.month}`,
        at,
      });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Family summary and year in review

export type BreatheFacts = {
  logged: number;
  green: number;
  amber: number;
  red: number;
  relieverDays: number;
};

/** Breathing days between `from` and `to` (inclusive) for a person with a plan. */
export async function breatheFactsFor(
  db: PrismaClient,
  userId: string,
  from: string,
  to: string,
) {
  const plan = await db.breathePlan.findUnique({
    where: { userId },
    select: { status: true, redAlerts: true, condition: true },
  });
  if (!plan) return null;
  const days = await db.breatheDay.findMany({
    where: { userId, day: { gte: from, lte: to } },
    select: { zone: true, relieverPuffs: true },
  });
  const facts: BreatheFacts = {
    logged: days.length,
    green: days.filter((d) => d.zone === "green").length,
    amber: days.filter((d) => d.zone === "amber").length,
    red: days.filter((d) => d.zone === "red").length,
    relieverDays: days.filter((d) => d.relieverPuffs > 0).length,
  };
  return { plan, facts };
}

/** Pure: the breathing sentence in a caregiver's monthly summary, or null. */
export function breatheSummaryLine(f: BreatheFacts): string | null {
  if (!f.logged) return null;
  const zones = [
    `${f.green} green`,
    f.amber ? `${f.amber} amber` : null,
    f.red ? `${f.red} red` : null,
  ]
    .filter(Boolean)
    .join(", ");
  return `Breathing noted on ${f.logged} day${f.logged === 1 ? "" : "s"}: ${zones}${
    f.relieverDays
      ? `; reliever needed on ${f.relieverDays} day${f.relieverDays === 1 ? "" : "s"}`
      : ""
  }.`;
}

// ---------------------------------------------------------------------------
// Emergency card

/** What a stranger or paramedic needs to know about the person's breathing. Null without an active plan. */
export async function breatheEmergencyFacts(db: PrismaClient, userId: string) {
  const p = await db.breathePlan.findUnique({
    where: { userId },
    select: {
      status: true,
      condition: true,
      reliever: true,
      preventer: true,
      redNote: true,
    },
  });
  if (!p || p.status !== "active") return null;
  return {
    condition:
      BREATHE_CONDITION_LABEL[p.condition as BreatheCondition] ?? p.condition,
    reliever: p.reliever,
    preventer: p.preventer,
    redSteps: p.redNote
      ? [p.redNote, ...BREATHE_ZONE_TEXT.red.steps.slice(1)]
      : BREATHE_ZONE_TEXT.red.steps,
  };
}

// ---------------------------------------------------------------------------
// Printable action plan card

/** The person's action plan as a printable card, in English or Hindi. Null without an active plan. */
export async function breatheCard(
  db: PrismaClient,
  userId: string,
  hindi = false,
) {
  const p = await db.breathePlan.findUnique({ where: { userId } });
  if (!p || p.status !== "active") return null;
  const [user, doctor] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    p.reviewedByDoctorId || p.startedByDoctorId
      ? db.doctorProfile.findUnique({
          where: { id: (p.reviewedByDoctorId ?? p.startedByDoctorId)! },
          select: { displayName: true, user: { select: { name: true } } },
        })
      : Promise.resolve(null),
  ]);
  const peak = peakFlowZones(p.bestPeakFlow);
  const zone = (z: "green" | "amber" | "red") => ({
    means: hindi ? BREATHE_ZONE_TEXT[z].meansHi : BREATHE_ZONE_TEXT[z].means,
    steps: hindi ? BREATHE_ZONE_TEXT[z].stepsHi : BREATHE_ZONE_TEXT[z].steps,
  });
  return {
    name: user?.name ?? "",
    condition:
      BREATHE_CONDITION_LABEL[p.condition as BreatheCondition] ?? p.condition,
    reliever: p.reliever,
    preventer: p.preventer,
    preventerDose: p.preventerDose,
    conditionKey: p.condition,
    inhalerKeys: p.inhalers,
    inhalers: p.inhalers.map(
      (x) => BREATHE_INHALER_LABEL[x as BreatheInhaler] ?? x,
    ),
    bestPeakFlow: p.bestPeakFlow,
    peak: peak
      ? {
          green: `${peak.amber} – ${p.bestPeakFlow}`,
          amber: `${peak.red} – ${peak.amber - 1}`,
          red: `< ${peak.red}`,
        }
      : null,
    doctorPhone: p.doctorPhone,
    doctorName: doctor
      ? doctor.displayName?.trim() || doctor.user.name || null
      : null,
    reviewedLabel: p.reviewedDay ? dayLabel(p.reviewedDay) : null,
    green: zone("green"),
    amber: { ...zone("amber"), note: p.amberNote },
    red: { ...zone("red"), note: p.redNote },
  };
}

export type BreatheCard = NonNullable<Awaited<ReturnType<typeof breatheCard>>>;
