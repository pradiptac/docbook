import { randomBytes } from "node:crypto";
import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getSystemSetting } from "../settings/service";
import { getActivityConfig } from "./activity";
import { istDateString } from "./dates";
import { notifyUser } from "./inbox";
import { homePlanEarnings } from "./home-plans";
import { checkinEarnings } from "./daily-checkin";
import { quitEarnings } from "./quit-rewards";
import { breatheEarnings } from "./breathe-rewards";
import { mindEarnings } from "./mind-rewards";
import { sugarEarnings } from "./sugar-rewards";
import { jointEarnings } from "./joint-rewards";

/**
 * Care points: patients earn points for looking after their health (visits,
 * confirming, readings, reviews, vaccines, finishing a programme) and turn
 * them into a personal discount code. Earning is worked out from what
 * already happened, so it is safe to run again: each thing counts once.
 */

export type PointsConfig = {
  enabled: boolean;
  perVisit: number;
  redeemPoints: number;
  redeemValuePaise: number;
};
export const POINTS_DEFAULTS: PointsConfig = {
  enabled: true,
  perVisit: 20,
  redeemPoints: 200,
  redeemValuePaise: 10_000,
};

/** Points per action, relative to a visit. */
export function pointsTable(perVisit: number) {
  return {
    visit: perVisit,
    confirmed: Math.max(1, Math.round(perVisit / 4)),
    review: Math.max(1, Math.round(perVisit / 2)),
    feedback: Math.max(1, Math.round(perVisit / 4)),
    reading: Math.max(1, Math.round(perVisit / 10)),
    diary: Math.max(1, Math.round(perVisit / 10)),
    activity: Math.max(1, Math.round(perVisit / 10)),
    vaccine: Math.max(1, Math.round(perVisit / 2)),
    programme: Math.round(perVisit * 1.5),
    quiz: Math.max(1, Math.round(perVisit / 4)),
    challenge: perVisit,
    birthday: Math.max(1, Math.round(perVisit / 2)),
    event: Math.max(1, Math.round(perVisit / 2)),
    homeplan: Math.max(1, Math.round(perVisit / 4)),
    planDone: perVisit,
    checkin: Math.max(1, Math.round(perVisit / 4)),
    quit1: Math.max(1, Math.round(perVisit / 4)),
    quit7: Math.max(1, Math.round(perVisit / 2)),
    quit30: perVisit,
    quit90: perVisit * 2,
    breatheWeek: Math.max(1, Math.round(perVisit / 4)),
    breatheCheck: Math.max(1, Math.round(perVisit / 4)),
    mindWeek: Math.max(1, Math.round(perVisit / 4)),
    mindCheck: Math.max(1, Math.round(perVisit / 4)),
    sugarWeek: Math.max(1, Math.round(perVisit / 4)),
    sugarA1c: Math.max(1, Math.round(perVisit / 2)),
    jointWeek: Math.max(1, Math.round(perVisit / 4)),
    jointDiary: Math.max(1, Math.round(perVisit / 4)),
  } as const;
}
export type EarnReason = keyof ReturnType<typeof pointsTable>;

export const EARN_LABEL: Record<EarnReason | "redeemed", string> = {
  visit: "Visit completed",
  confirmed: "Confirmed your visit",
  review: "Reviewed a doctor",
  feedback: "Shared visit feedback",
  reading: "Logged a reading",
  diary: "Kept your health diary",
  activity: "An active day",
  vaccine: "Vaccine recorded",
  programme: "Finished a health programme",
  quiz: "Answered the weekly health quiz",
  challenge: "Finished a health challenge",
  birthday: "Birthday gift",
  event: "Came to a health camp or class",
  homeplan: "A good week on your home plan",
  planDone: "Finished a home plan",
  checkin: "A full week of daily check-ins",
  quit1: "First tobacco-free day",
  quit7: "A tobacco-free week",
  quit30: "A tobacco-free month",
  quit90: "90 days tobacco-free",
  breatheWeek: "A full week of breathing checks",
  breatheCheck: "Monthly breathing check done",
  mindWeek: "A full week of mood notes",
  mindCheck: "Two-week mood check done",
  sugarWeek: "A steady week of sugar and BP readings",
  sugarA1c: "HbA1c test recorded",
  jointWeek: "A week of joint exercises",
  jointDiary: "A steady week of pain notes",
  redeemed: "Turned into a discount code",
};

/** The account holder's active days that were written down on the day or the day after. */
async function honestActivityDays(db: PrismaClient, userId: string, since: Date): Promise<string[]> {
  const cfg = await getActivityConfig(db);
  if (!cfg.enabled || !cfg.points) return [];
  const where = { personKey: userId, date: { gte: since } };
  const select = { date: true, createdAt: true } as const;
  const [days, sessions] = await Promise.all([
    db.activityDay.findMany({ where: { ...where, steps: { gt: 0 } }, select }),
    db.activitySession.findMany({ where, select }),
  ]);
  const iso = (r: { date: Date }) => r.date.toISOString().slice(0, 10);
  const honest = [...days, ...sessions].filter((r) => istDateString(r.createdAt, -1) <= iso(r));
  return [...new Set(honest.map(iso))].sort();
}

/** Readings earn on at most this many days a month. */
export const READING_DAYS_PER_MONTH = 10;
/** Diary days earn on at most this many days a month (entries are today or yesterday only). */
export const DIARY_DAYS_PER_MONTH = 10;
/** Days with activity earn on at most this many days a month. */
export const ACTIVITY_DAYS_PER_MONTH = 10;
const DAY = 86_400_000;
const IST_MS = 330 * 60_000;
const istDay = (d: Date) =>
  new Date(d.getTime() + IST_MS).toISOString().slice(0, 10);

function int(raw: string | null, fallback: number, min: number, max: number) {
  if (raw == null || raw.trim() === "") return fallback;
  const n = Number(raw);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
}

export async function getPointsConfig(db: PrismaClient): Promise<PointsConfig> {
  const [on, visit, pts, val] = await Promise.all(
    [
      "points.enabled",
      "points.per_visit",
      "points.redeem_points",
      "points.redeem_value_paise",
    ].map((k) => getSystemSetting(db, k)),
  );
  const d = POINTS_DEFAULTS;
  return {
    enabled:
      on!.value == null || on!.value.trim() === ""
        ? d.enabled
        : on!.value === "true",
    perVisit: int(visit!.value, d.perVisit, 1, 1000),
    redeemPoints: int(pts!.value, d.redeemPoints, 10, 100_000),
    redeemValuePaise: int(val!.value, d.redeemValuePaise, 100, 1_000_000),
  };
}

/** Pure: which reading days earn, at most N per IST month. */
export function earningReadingDays(
  days: string[],
  perMonth = READING_DAYS_PER_MONTH,
  /** Days that already earned; they count toward each month's cap. */
  alreadyEarned: string[] = [],
): string[] {
  const byMonth = new Map<string, number>();
  const earned = new Set(alreadyEarned);
  for (const d of earned)
    byMonth.set(d.slice(0, 7), (byMonth.get(d.slice(0, 7)) ?? 0) + 1);
  const out: string[] = [];
  for (const d of [...new Set(days)].sort()) {
    if (earned.has(d)) continue;
    const m = d.slice(0, 7);
    const n = byMonth.get(m) ?? 0;
    if (n >= perMonth) continue;
    byMonth.set(m, n + 1);
    out.push(d);
  }
  return out;
}

/** A vaccine earns only if it was logged within this many days of the dose. */
export const VACCINE_LOG_WINDOW_DAYS = 14;
/** At most this many vaccine awards per IST calendar year (per account). */
export const VACCINE_AWARDS_PER_YEAR = 6;

/**
 * Pure: which vaccine doses earn. Patients mark doses themselves, so only
 * doses logged close to when they were given count, with a yearly cap.
 */
export function earningVaccines(
  doses: Array<{ id: string; givenOn: Date; loggedAt: Date }>,
  earned: Array<{ refId: string; at: Date }>,
  perYear = VACCINE_AWARDS_PER_YEAR,
): Array<{ id: string; givenOn: Date }> {
  const year = (d: Date) => new Date(d.getTime() + IST_MS).getUTCFullYear();
  const done = new Set(earned.map((e) => e.refId));
  const byYear = new Map<number, number>();
  for (const e of earned)
    byYear.set(year(e.at), (byYear.get(year(e.at)) ?? 0) + 1);
  const out: Array<{ id: string; givenOn: Date }> = [];
  for (const d of [...doses].sort(
    (a, b) => a.givenOn.getTime() - b.givenOn.getTime(),
  )) {
    if (done.has(d.id)) continue;
    const lag = d.loggedAt.getTime() - d.givenOn.getTime();
    if (lag < -DAY || lag > VACCINE_LOG_WINDOW_DAYS * DAY) continue;
    const y = year(d.givenOn);
    if ((byYear.get(y) ?? 0) >= perYear) continue;
    byYear.set(y, (byYear.get(y) ?? 0) + 1);
    out.push({ id: d.id, givenOn: d.givenOn });
  }
  return out;
}

/** Earn points for everything this patient did since the start of last year. Returns points added now. */
export async function syncCarePoints(
  db: PrismaClient,
  userId: string,
  now = new Date(),
): Promise<number> {
  const cfg = await getPointsConfig(db);
  if (!cfg.enabled) return 0;
  const t = pointsTable(cfg.perVisit);
  const since = new Date(
    Date.UTC(new Date(now.getTime() + IST_MS).getUTCFullYear() - 1, 0, 1) -
      IST_MS,
  );
  const [visits, reviews, feedback, readings, vaccines, programmes, camps] =
    await Promise.all([
      db.appointment.findMany({
        where: {
          patientUserId: userId,
          status: "COMPLETED",
          startsAt: { gte: since, lte: now },
        },
        select: { id: true, patientConfirmedAt: true, startsAt: true },
      }),
      db.doctorReview.findMany({
        where: { patientUserId: userId, createdAt: { gte: since } },
        select: { id: true, createdAt: true },
      }),
      db.visitFeedback.findMany({
        where: { patientUserId: userId, createdAt: { gte: since } },
        select: { id: true, createdAt: true },
      }),
      // By the day it was logged: the reading's own date is typed by the patient.
      db.vitalReading.findMany({
        where: {
          ownerUserId: userId,
          recordedByUserId: null,
          createdAt: { gte: since, lte: now },
        },
        select: { createdAt: true },
      }),
      db.vaccineDose.findMany({
        // givenOn is a calendar day (UTC midnight), so bound it by days too.
        where: {
          userId,
          givenOn: { gte: new Date(since.getTime() + IST_MS), lte: now },
        },
        select: { id: true, givenOn: true, updatedAt: true },
      }),
      db.healthProgram.findMany({
        where: { patientUserId: userId, endedAt: { gte: since, lte: now } },
        select: { id: true, startDate: true, endedAt: true },
      }),
      // Plan K3: came to a health camp, talk or class (once per event, family included).
      db.healthEventSignup.findMany({
        where: { userId, checkedInAt: { gte: since, lte: now } },
        select: { eventId: true, checkedInAt: true },
        orderBy: { checkedInAt: "asc" },
      }),
    ]);
  type Row = {
    userId: string;
    points: number;
    reason: EarnReason;
    refId: string;
    createdAt: Date;
  };
  const rows: Row[] = [];
  const add = (reason: EarnReason, refId: string, at: Date) =>
    rows.push({ userId, points: t[reason], reason, refId, createdAt: at });
  for (const v of visits) {
    add("visit", v.id, v.startsAt);
    if (v.patientConfirmedAt) add("confirmed", v.id, v.startsAt);
  }
  for (const r of reviews) add("review", r.id, r.createdAt);
  for (const f of feedback) add("feedback", f.id, f.createdAt);
  const earnedBefore = await db.carePointEntry.findMany({
    where: {
      userId,
      reason: { in: ["reading", "vaccine", "diary", "activity"] },
      createdAt: { gte: since },
    },
    select: { reason: true, refId: true, createdAt: true },
  });
  // Diary entries can only be written for today or yesterday, so their day is honest.
  const diaryDays = await db.healthDiaryEntry.findMany({
    where: { userId, date: { gte: new Date(since.getTime() + IST_MS) } },
    select: { date: true },
  });
  for (const d of earningReadingDays(
    diaryDays.map((e) => e.date.toISOString().slice(0, 10)),
    DIARY_DAYS_PER_MONTH,
    earnedBefore.filter((e) => e.reason === "diary").map((e) => e.refId),
  ))
    add("diary", d, new Date(`${d}T06:30:00Z`));
  for (const d of earningReadingDays(
    await honestActivityDays(db, userId, since),
    ACTIVITY_DAYS_PER_MONTH,
    earnedBefore.filter((e) => e.reason === "activity").map((e) => e.refId),
  ))
    add("activity", d, new Date(`${d}T06:30:00Z`));
  const readingDaysEarned = earnedBefore
    .filter((e) => e.reason === "reading")
    .map((e) => e.refId);
  for (const d of earningReadingDays(
    readings.map((r) => istDay(r.createdAt)),
    READING_DAYS_PER_MONTH,
    readingDaysEarned,
  ))
    add("reading", d, new Date(`${d}T06:30:00Z`));
  for (const v of earningVaccines(
    vaccines.map((x) => ({
      id: x.id,
      givenOn: x.givenOn!,
      loggedAt: x.updatedAt,
    })),
    earnedBefore
      .filter((e) => e.reason === "vaccine")
      .map((e) => ({ refId: e.refId, at: e.createdAt })),
  ))
    add("vaccine", v.id, v.givenOn);
  // A programme counts once it ran at least 4 weeks.
  for (const p of programmes)
    if (p.endedAt!.getTime() - p.startDate.getTime() >= 28 * DAY)
      add("programme", p.id, p.endedAt!);
  for (const c of new Map(camps.map((c) => [c.eventId, c])).values())
    add("event", c.eventId, c.checkedInAt!);
  // Plan L3: a good week on a home exercise or diet plan, and finishing one.
  for (const e of await homePlanEarnings(db, userId, since, now))
    add(e.reason, e.refId, e.at);
  // Plan M1: a Monday-to-Sunday week with at least six daily check-ins.
  for (const e of await checkinEarnings(db, userId, since, now))
    add(e.reason, e.refId, e.at);
  // Plan N3: days ticked tobacco-free on a quit plan (1, 7, 30 and 90).
  for (const e of await quitEarnings(db, userId, since, now))
    add(e.reason, e.refId, e.at);
  // Plan O3: a full week of breathing checks and each monthly control check.
  for (const e of await breatheEarnings(db, userId, since, now))
    add(e.reason, e.refId, e.at);
  // Plan P3: a full week of mood notes and each two-week check (at most one every 13 days).
  for (const e of await mindEarnings(db, userId, since, now))
    add(e.reason, e.refId, e.at);
  // Plan Q3: a week with sugar or BP readings on 5 days and each HbA1c (at most one every 80 days).
  for (const e of await sugarEarnings(db, userId, since, now))
    add(e.reason, e.refId, e.at);
  // Plan R3: a week with the joint exercises ticked on 4 days, and one with pain noted on 5 days.
  for (const e of await jointEarnings(db, userId, since, now))
    add(e.reason, e.refId, e.at);
  if (!rows.length) return 0;
  const before = await pointsBalance(db, userId);
  const r = await db.carePointEntry.createMany({
    data: rows,
    skipDuplicates: true,
  });
  return r.count ? (await pointsBalance(db, userId)) - before : 0;
}

export async function pointsBalance(db: PrismaClient, userId: string) {
  const a = await db.carePointEntry.aggregate({
    where: { userId },
    _sum: { points: true },
  });
  return a._sum.points ?? 0;
}

export type CarePointsView = {
  enabled: boolean;
  balance: number;
  earnedThisYear: number;
  redeemPoints: number;
  redeemValuePaise: number;
  table: Record<EarnReason, number>;
  readingDaysPerMonth: number;
  history: Array<{
    id: string;
    points: number;
    reason: string;
    label: string;
    at: string;
  }>;
  rewards: Array<{
    code: string;
    valuePaise: number;
    endsAt: string | null;
    used: boolean;
    expired: boolean;
  }>;
};

export async function carePointsView(
  db: PrismaClient,
  userId: string,
  now = new Date(),
  opts: { take?: number } = {},
): Promise<CarePointsView> {
  const cfg = await getPointsConfig(db);
  if (cfg.enabled) await syncCarePoints(db, userId, now);
  const yearStart = new Date(
    Date.UTC(new Date(now.getTime() + IST_MS).getUTCFullYear(), 0, 1) - IST_MS,
  );
  const [balance, year, history, coupons] = await Promise.all([
    pointsBalance(db, userId),
    db.carePointEntry.aggregate({
      where: { userId, points: { gt: 0 }, createdAt: { gte: yearStart } },
      _sum: { points: true },
    }),
    db.carePointEntry.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: opts.take ?? 50,
    }),
    db.coupon.findMany({
      where: { ownerUserId: userId },
      orderBy: { createdAt: "desc" },
      take: opts.take ?? 20,
      select: {
        code: true,
        value: true,
        endsAt: true,
        usedCount: true,
        isActive: true,
      },
    }),
  ]);
  return {
    enabled: cfg.enabled,
    balance,
    earnedThisYear: year._sum.points ?? 0,
    redeemPoints: cfg.redeemPoints,
    redeemValuePaise: cfg.redeemValuePaise,
    table: pointsTable(cfg.perVisit),
    readingDaysPerMonth: READING_DAYS_PER_MONTH,
    history: history.map((h) => ({
      id: h.id,
      points: h.points,
      reason: h.reason,
      label: EARN_LABEL[h.reason as EarnReason] ?? h.reason,
      at: h.createdAt.toISOString(),
    })),
    rewards: coupons.map((c) => ({
      code: c.code,
      valuePaise: c.value,
      endsAt: c.endsAt?.toISOString() ?? null,
      used: c.usedCount > 0,
      expired: !c.isActive || (c.endsAt != null && c.endsAt <= now),
    })),
  };
}

const REWARD_DAYS = 90;

/** Spend points for a personal one-time discount code. */
export async function redeemCarePoints(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  const cfg = await getPointsConfig(db);
  if (!cfg.enabled)
    throw new AuthorizationError(
      "POINTS_OFF",
      "Care points are turned off.",
      403,
    );
  return db.$transaction(async (tx) => {
    // One redeem at a time per patient.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`points:${userId}`}))`;
    const a = await tx.carePointEntry.aggregate({
      where: { userId },
      _sum: { points: true },
    });
    const balance = a._sum.points ?? 0;
    if (balance < cfg.redeemPoints) {
      throw new AuthorizationError(
        "POINTS_LOW",
        `You need ${cfg.redeemPoints} points. You have ${balance}.`,
        400,
      );
    }
    const code = `CARE-${randomBytes(4).toString("hex").toUpperCase()}`;
    const coupon = await tx.coupon.create({
      data: {
        code,
        description: `Care points reward (${cfg.redeemPoints} points)`,
        kind: "FLAT",
        value: cfg.redeemValuePaise,
        totalLimit: 1,
        perUserLimit: 1,
        startsAt: now,
        endsAt: new Date(now.getTime() + REWARD_DAYS * DAY),
        scope: "ALL",
        ownerUserId: userId,
        createdById: userId,
      },
    });
    await tx.carePointEntry.create({
      data: {
        userId,
        points: -cfg.redeemPoints,
        reason: "redeemed",
        refId: coupon.id,
        note: code,
        createdAt: now,
      },
    });
    return {
      code,
      valuePaise: cfg.redeemValuePaise,
      endsAt: coupon.endsAt!.toISOString(),
      balance: balance - cfg.redeemPoints,
    };
  });
}

/** Sweep: earn points for patients active in the last 2 days; tell them once they can redeem. */
export async function sendCarePoints(db: PrismaClient, now = new Date()) {
  const cfg = await getPointsConfig(db);
  if (!cfg.enabled) return { carePoints: 0 };
  const since = new Date(now.getTime() - 2 * DAY);
  const [a, r, v] = await Promise.all([
    db.appointment.findMany({
      where: { status: "COMPLETED", updatedAt: { gte: since } },
      distinct: ["patientUserId"],
      select: { patientUserId: true },
      take: 2000,
    }),
    db.doctorReview.findMany({
      where: { createdAt: { gte: since } },
      distinct: ["patientUserId"],
      select: { patientUserId: true },
      take: 2000,
    }),
    db.vitalReading.findMany({
      where: { createdAt: { gte: since }, recordedByUserId: null },
      distinct: ["ownerUserId"],
      select: { ownerUserId: true },
      take: 2000,
    }),
  ]);
  // Plan diaries and home plans earn points too, so people active only there are synced as well.
  const recent = { updatedAt: { gte: since } };
  const [jd, md, bd, qd, cd, hd, ad, as, ex, dp] = await Promise.all([
    db.jointDay.groupBy({ by: ["userId"], where: recent }),
    db.mindDay.groupBy({ by: ["userId"], where: recent }),
    db.breatheDay.groupBy({ by: ["userId"], where: recent }),
    db.quitDay.groupBy({ by: ["userId"], where: recent }),
    db.dailyCheckinDay.groupBy({ by: ["userId"], where: recent }),
    db.healthDiaryEntry.groupBy({ by: ["userId"], where: recent }),
    db.activityDay.groupBy({ by: ["userId"], where: recent }),
    db.activitySession.groupBy({ by: ["userId"], where: { createdAt: { gte: since } } }),
    db.exercisePlan.findMany({
      where: { logs: { some: recent } },
      select: { patientUserId: true },
    }),
    db.dietPlan.findMany({
      where: { logs: { some: recent } },
      select: { patientUserId: true },
    }),
  ]);
  const users = new Set([
    ...a.map((x) => x.patientUserId),
    ...r.map((x) => x.patientUserId),
    ...v.map((x) => x.ownerUserId),
    ...[jd, md, bd, qd, cd, hd, ad, as].flatMap((rows) => rows.map((x) => x.userId)),
    ...[ex, dp].flatMap((rows) => rows.map((x) => x.patientUserId)),
  ]);
  let synced = 0;
  for (const userId of users) {
    const added = await syncCarePoints(db, userId, now);
    if (!added) continue;
    synced += 1;
    const balance = await pointsBalance(db, userId);
    if (balance >= cfg.redeemPoints && balance - added < cfg.redeemPoints) {
      await notifyUser(
        db,
        {
          userId,
          kind: "appointment",
          title: `You have ${balance} care points`,
          body: `Turn ${cfg.redeemPoints} points into ₹${cfg.redeemValuePaise / 100} off your next visit.`,
          href: "/patient/points",
        },
        { now },
      );
    }
  }
  return { carePoints: synced };
}
