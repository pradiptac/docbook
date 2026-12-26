import type { PrismaClient } from "@docbook/database";
import { homePlansWeek } from "./home-plans";
import { AuthorizationError } from "../authz/permissions";
import { istDateString, istMinuteOfDay } from "./dates";
import { istWeekStart } from "./daily-tips";
import { notifyUser } from "./inbox";
import { myCheckups } from "./moments";

/**
 * Plan I4: "Your week", a Sunday summary for patients (diary days, doses,
 * challenge days, quiz, tips, care points, visits, check-ups) with one win
 * and one thing to try next week; and the admin engagement report.
 */

const DAY = 86_400_000;
const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
/** IST midnight at the start of a yyyy-mm-dd day, as a UTC instant. */
const istStart = (day: string) =>
  new Date(Date.parse(`${day}T00:00:00Z`) - 330 * 60_000);

export type WeekStats = {
  diaryDays: number;
  dosesTaken: number;
  dosesPlanned: number;
  challengeDays: number;
  challengesFinished: number;
  quizAnswered: boolean;
  tipsRead: number;
  points: number;
  visits: number;
  checkupsDone: number;
};

/** Pure: doses planned in [from, to] for reminders with their own start/end and times per day. */
export function plannedDoses(
  reminders: {
    times: string[];
    startDate: string;
    endDate: string | null;
    active: boolean;
  }[],
  from: string,
  to: string,
): number {
  let n = 0;
  for (const r of reminders) {
    if (!r.active || !r.times.length) continue;
    const a = r.startDate > from ? r.startDate : from;
    const b = r.endDate && r.endDate < to ? r.endDate : to;
    if (b < a) continue;
    const days =
      Math.round(
        (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY,
      ) + 1;
    n += days * r.times.length;
  }
  return n;
}

export type WeekNote = {
  key: string;
  text: string;
  href: string | null;
  count?: number;
  last?: number;
};

/** Pure: the best thing that happened this week. */
export function weekWin(
  s: WeekStats,
  lastWeek: WeekStats | null,
): WeekNote | null {
  if (s.challengesFinished)
    return {
      key: "challenge",
      count: s.challengesFinished,
      text: `You finished ${s.challengesFinished === 1 ? "a health challenge" : `${s.challengesFinished} health challenges`}.`,
      href: "/patient/challenges",
    };
  if (s.dosesPlanned >= 7 && s.dosesTaken >= s.dosesPlanned)
    return {
      key: "doses",
      text: "You took every dose this week.",
      href: "/patient/medicines",
    };
  if (s.diaryDays >= 7)
    return {
      key: "diary7",
      text: "You kept your health diary every day.",
      href: "/patient/diary",
    };
  if (lastWeek && s.diaryDays > lastWeek.diaryDays && s.diaryDays >= 3)
    return {
      key: "diaryUp",
      count: s.diaryDays,
      last: lastWeek.diaryDays,
      text: `${s.diaryDays} diary days, up from ${lastWeek.diaryDays} last week.`,
      href: "/patient/diary",
    };
  if (s.checkupsDone)
    return {
      key: "checkups",
      count: s.checkupsDone,
      text: `You ticked off ${s.checkupsDone === 1 ? "a check-up" : `${s.checkupsDone} check-ups`}.`,
      href: "/patient/checkups",
    };
  if (s.challengeDays >= 5)
    return {
      key: "challengeDays",
      count: s.challengeDays,
      text: `You did your challenge on ${s.challengeDays} days.`,
      href: "/patient/challenges",
    };
  if (s.visits)
    return {
      key: "visit",
      text: "You looked after your health with a visit this week.",
      href: "/patient/appointments",
    };
  if (s.points > 0)
    return {
      key: "points",
      count: s.points,
      text: `You earned ${s.points} care points.`,
      href: "/patient/points",
    };
  return null;
}

/** Pure: one small thing to try next week, from what is missing. */
export function weekNext(
  s: WeekStats,
  ctx: { hasReminders: boolean; activeChallenges: number; checkupsDue: number },
): WeekNote {
  if (
    ctx.hasReminders &&
    s.dosesPlanned > 0 &&
    s.dosesTaken < s.dosesPlanned * 0.8
  )
    return {
      key: "doses",
      text: "Tick each dose when you take it. A reminder time that suits your day helps.",
      href: "/patient/medicines",
    };
  if (s.diaryDays < 3)
    return {
      key: "diary",
      text: "Try a 1-minute diary entry on 3 days next week.",
      href: "/patient/diary",
    };
  if (!ctx.activeChallenges)
    return {
      key: "challenge",
      text: "Start a 7-day challenge, alone or with family.",
      href: "/patient/challenges",
    };
  if (ctx.checkupsDue)
    return {
      key: "checkups",
      count: ctx.checkupsDue,
      text: `Book one of your ${ctx.checkupsDue} check-ups due this year.`,
      href: "/patient/checkups",
    };
  if (!s.quizAnswered)
    return {
      key: "quiz",
      text: "Answer the weekly quiz on Home for care points.",
      href: "/patient",
    };
  return {
    key: "keep",
    text: "Keep it up. Small steps every day add up.",
    href: null,
  };
}

async function statsFor(
  db: PrismaClient,
  userId: string,
  from: string,
  to: string,
): Promise<WeekStats> {
  const fromAt = istStart(from);
  const toAt = istStart(addDays(to, 1));
  const [
    diary,
    reminders,
    checkins,
    finished,
    quiz,
    tips,
    points,
    visits,
    checkups,
  ] = await Promise.all([
    db.healthDiaryEntry.findMany({
      where: {
        userId,
        date: {
          gte: new Date(`${from}T00:00:00Z`),
          lte: new Date(`${to}T00:00:00Z`),
        },
      },
      select: { date: true },
    }),
    db.medicineReminder.findMany({
      where: { userId, active: true },
      select: {
        times: true,
        startDate: true,
        endDate: true,
        active: true,
        doses: {
          where: {
            status: "taken",
            date: {
              gte: new Date(`${from}T00:00:00Z`),
              lte: new Date(`${to}T00:00:00Z`),
            },
          },
          select: { id: true },
        },
      },
    }),
    db.challengeCheckin.count({
      where: { member: { userId }, day: { gte: from, lte: to } },
    }),
    db.challengeMember.count({
      where: { userId, finishedAt: { gte: fromAt, lt: toAt } },
    }),
    db.healthTipView.count({
      where: { userId, answeredAt: { gte: fromAt, lt: toAt } },
    }),
    db.healthTipView.count({
      where: { userId, tip: { kind: "tip" }, day: { gte: from, lte: to } },
    }),
    db.carePointEntry.aggregate({
      where: {
        userId,
        points: { gt: 0 },
        createdAt: { gte: fromAt, lt: toAt },
      },
      _sum: { points: true },
    }),
    db.appointment.count({
      where: {
        patientUserId: userId,
        status: "COMPLETED",
        startsAt: { gte: fromAt, lt: toAt },
      },
    }),
    db.checkupDone.count({
      where: {
        userId,
        doneOn: {
          gte: new Date(`${from}T00:00:00Z`),
          lte: new Date(`${to}T00:00:00Z`),
        },
      },
    }),
  ]);
  const day = (d: Date) => d.toISOString().slice(0, 10);
  return {
    diaryDays: new Set(diary.map((d) => day(d.date))).size,
    dosesTaken: reminders.reduce((n, r) => n + r.doses.length, 0),
    dosesPlanned: plannedDoses(
      reminders.map((r) => ({
        times: r.times,
        startDate: day(r.startDate),
        endDate: r.endDate ? day(r.endDate) : null,
        active: r.active,
      })),
      from,
      to,
    ),
    challengeDays: checkins,
    challengesFinished: finished,
    quizAnswered: quiz > 0,
    tipsRead: tips,
    points: points._sum.points ?? 0,
    visits,
    checkupsDone: checkups,
  };
}

/** Pure: which week a summary is for. Sunday shows this week; Monday to Saturday show last week unless asked. */
export function summaryWeek(
  today: string,
  which: "auto" | "this" | "last" = "auto",
) {
  const thisStart = istWeekStart(today);
  const isSunday = addDays(thisStart, 6) === today;
  const useThis = which === "this" || (which === "auto" && isSunday);
  const start = useThis ? thisStart : addDays(thisStart, -7);
  const end = addDays(start, 6);
  return { start, end, through: useThis ? today : end, current: useThis };
}

export async function myWeek(
  db: PrismaClient,
  userId: string,
  which: "auto" | "this" | "last" = "auto",
  now = new Date(),
) {
  const today = istDateString(now);
  const w = summaryWeek(today, which);
  const prevStart = addDays(w.start, -7);
  const [
    stats,
    last,
    user,
    activeChallenges,
    hasReminders,
    nextVisit,
    checkups,
  ] = await Promise.all([
    statsFor(db, userId, w.start, w.through),
    statsFor(db, userId, prevStart, addDays(prevStart, 6)),
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    db.challengeMember.count({
      where: {
        userId,
        leftAt: null,
        challenge: {
          cancelledAt: null,
          endDate: { gte: new Date(`${today}T00:00:00Z`) },
        },
      },
    }),
    db.medicineReminder
      .count({ where: { userId, active: true } })
      .then((n) => n > 0),
    db.appointment
      .findFirst({
        where: {
          patientUserId: userId,
          startsAt: { gte: now, lt: new Date(now.getTime() + 14 * DAY) },
          status: { in: ["CONFIRMED", "PENDING_CONFIRMATION"] },
        },
        orderBy: { startsAt: "asc" },
        select: {
          id: true,
          startsAt: true,
          doctor: {
            select: { displayName: true, user: { select: { name: true } } },
          },
        },
      })
      .catch(() => null),
    myCheckups(db, userId, "en", now),
  ]);
  // Plan L3: home exercise and diet plans that ran this week.
  const homePlans = await homePlansWeek(db, userId, w.start, w.through);
  const closed = await db.patientMoment.findUnique({
    where: { userId_key: { userId, key: `week:${w.start}` } },
    select: { dismissedAt: true },
  });
  return {
    name: user?.name?.split(/\s+/)[0] ?? "there",
    start: w.start,
    end: w.end,
    through: w.through,
    current: w.current,
    stats,
    last,
    win: weekWin(stats, last),
    next: weekNext(stats, {
      hasReminders,
      activeChallenges,
      checkupsDue: checkups.dueNow,
    }),
    nextVisit: nextVisit
      ? {
          id: nextVisit.id,
          at: nextVisit.startsAt.toISOString(),
          doctor:
            nextVisit.doctor?.displayName?.trim() ||
            nextVisit.doctor?.user.name ||
            "your doctor",
        }
      : null,
    activeChallenges,
    checkupsDue: checkups.dueNow,
    homePlans,
    closed: !!closed?.dismissedAt,
    /** Show the Home card on Sunday (this week) and Monday (last week). */
    homeCard:
      !closed?.dismissedAt && (w.current || addDays(w.end, 1) === today),
  };
}

export type MyWeek = Awaited<ReturnType<typeof myWeek>>;

export async function closeWeekCard(
  db: PrismaClient,
  userId: string,
  input: { start?: unknown },
) {
  const start =
    typeof input.start === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.start)
      ? input.start
      : null;
  if (!start || istWeekStart(start) !== start)
    throw new AuthorizationError("VALIDATION_ERROR", "Choose a week.", 400);
  const key = `week:${start}`;
  await db.patientMoment.upsert({
    where: { userId_key: { userId, key } },
    create: { userId, key, dismissedAt: new Date() },
    update: { dismissedAt: new Date() },
  });
  return { closed: true };
}

/** Pure: the short line for the Sunday notice. */
export function weekLine(
  s: WeekStats,
  plans: { logged: number; days: number }[] = [],
): string {
  const parts: string[] = [];
  const planDays = plans.reduce((n, p) => n + p.logged, 0);
  if (planDays)
    parts.push(`${planDays} home plan ${planDays === 1 ? "day" : "days"}`);
  if (s.diaryDays)
    parts.push(`${s.diaryDays} diary ${s.diaryDays === 1 ? "day" : "days"}`);
  if (s.dosesPlanned) parts.push(`${s.dosesTaken} of ${s.dosesPlanned} doses`);
  if (s.challengeDays)
    parts.push(
      `${s.challengeDays} challenge ${s.challengeDays === 1 ? "day" : "days"}`,
    );
  if (s.points) parts.push(`${s.points} care points`);
  return parts.length ? `${parts.join(" · ")}.` : "See how your week went.";
}

/** Sweep step: Sunday after 6 pm IST, one "Your week" notice for patients who did something this week. */
export async function sendWeekSummaries(db: PrismaClient, now = new Date()) {
  const today = istDateString(now);
  const start = istWeekStart(today);
  if (addDays(start, 6) !== today || istMinuteOfDay(now) < 18 * 60)
    return { weekSummaries: 0 };
  const fromAt = istStart(start);
  const users = await db.$queryRaw<{ id: string }[]>`
    SELECT DISTINCT id FROM (
      SELECT "userId" AS id FROM health_diary_entry WHERE date >= ${new Date(`${start}T00:00:00Z`)}
      UNION SELECT r."userId" FROM medicine_dose_log d JOIN medicine_reminder r ON r.id = d."reminderId" WHERE d.date >= ${new Date(`${start}T00:00:00Z`)}
      UNION SELECT m."userId" FROM challenge_checkin c JOIN challenge_member m ON m.id = c."memberId" WHERE c.day >= ${start}
      UNION SELECT "userId" FROM health_tip_view WHERE day >= ${start}
      UNION SELECT "userId" FROM care_point_entry WHERE "createdAt" >= ${fromAt} AND points > 0
      UNION SELECT p."patientUserId" FROM exercise_plan_log l JOIN exercise_plan p ON p.id = l."planId" WHERE l.day >= ${start}
      UNION SELECT p."patientUserId" FROM diet_plan_log l JOIN diet_plan p ON p.id = l."planId" WHERE l.day >= ${start}
    ) u LIMIT 3000`;
  let sent = 0;
  for (const u of users) {
    const key = `week:${start}`;
    const r = await db.patientMoment.createMany({
      data: [{ userId: u.id, key, notifiedAt: now }],
      skipDuplicates: true,
    });
    if (!r.count) continue;
    const s = await statsFor(db, u.id, start, today);
    const plans = await homePlansWeek(db, u.id, start, today);
    await notifyUser(db, {
      userId: u.id,
      kind: "summary",
      title: "Your week",
      body: weekLine(s, plans),
      href: "/patient/week",
    }).catch(() => null);
    sent++;
  }
  return { weekSummaries: sent };
}

// ---------- Admin engagement report ----------

export async function engagementReport(
  db: PrismaClient,
  weeks = 8,
  now = new Date(),
) {
  const today = istDateString(now);
  const thisStart = istWeekStart(today);
  const starts = Array.from({ length: weeks }, (_, i) =>
    addDays(thisStart, -7 * (weeks - 1 - i)),
  );
  const first = starts[0]!;
  const firstAt = istStart(first);
  const wk = (d: string) => istWeekStart(d);
  const atDay = (d: Date) => istDateString(d);

  const [
    tipViews,
    checkins,
    members,
    diary,
    doses,
    checkupsDone,
    moments,
    points,
    challengesAll,
    tipsTop,
  ] = await Promise.all([
    db.healthTipView.findMany({
      where: { day: { gte: first } },
      select: {
        userId: true,
        day: true,
        answeredAt: true,
        helpful: true,
        tip: { select: { kind: true } },
      },
    }),
    db.challengeCheckin.findMany({
      where: { day: { gte: first } },
      select: { day: true, member: { select: { userId: true } } },
    }),
    db.challengeMember.findMany({
      where: {
        OR: [{ joinedAt: { gte: firstAt } }, { finishedAt: { gte: firstAt } }],
      },
      select: { joinedAt: true, finishedAt: true },
    }),
    db.healthDiaryEntry.findMany({
      where: { date: { gte: new Date(`${first}T00:00:00Z`) } },
      select: { userId: true, date: true },
    }),
    db.$queryRaw<{ userId: string; date: Date }[]>`
      SELECT r."userId", d.date FROM medicine_dose_log d JOIN medicine_reminder r ON r.id = d."reminderId"
      WHERE d.date >= ${new Date(`${first}T00:00:00Z`)} AND d.status = 'taken'`,
    db.checkupDone.findMany({
      where: { doneOn: { gte: new Date(`${first}T00:00:00Z`) } },
      select: { userId: true, doneOn: true },
    }),
    db.patientMoment.findMany({
      where: { createdAt: { gte: firstAt } },
      select: {
        key: true,
        notifiedAt: true,
        dismissedAt: true,
        createdAt: true,
      },
    }),
    db.carePointEntry.findMany({
      where: {
        createdAt: { gte: firstAt },
        reason: { in: ["quiz", "challenge", "birthday", "diary"] },
      },
      select: { reason: true, points: true, createdAt: true },
    }),
    db.healthChallenge.findMany({
      where: { createdAt: { gte: firstAt } },
      select: {
        templateKey: true,
        kind: true,
        _count: { select: { members: true } },
        members: { where: { finishedAt: { not: null } }, select: { id: true } },
      },
    }),
    db.healthTip.findMany({
      where: { kind: "tip" },
      select: {
        id: true,
        title: true,
        _count: { select: { views: true } },
        views: { where: { helpful: true }, select: { id: true } },
      },
      orderBy: { views: { _count: "desc" } },
      take: 5,
    }),
  ]);

  const blank = () => ({
    active: new Set<string>(),
    tipReaders: new Set<string>(),
    quizAnswers: 0,
    helpful: 0,
    challengePeople: new Set<string>(),
    challengeJoins: 0,
    challengeFinishes: 0,
    diaryPeople: new Set<string>(),
    dosePeople: new Set<string>(),
    checkups: 0,
    weekNotices: 0,
    momentsClosed: 0,
    points: 0,
  });
  const by = new Map(starts.map((s) => [s, blank()]));
  const at = (day: string) => by.get(wk(day));
  for (const v of tipViews) {
    const b = at(v.day);
    if (!b) continue;
    b.active.add(v.userId);
    if (v.tip.kind === "tip") b.tipReaders.add(v.userId);
    if (v.helpful) b.helpful++;
    if (v.answeredAt) {
      const a = at(atDay(v.answeredAt));
      if (a) a.quizAnswers++;
    }
  }
  for (const c of checkins) {
    const b = at(c.day);
    if (!b) continue;
    b.active.add(c.member.userId);
    b.challengePeople.add(c.member.userId);
  }
  for (const m of members) {
    const j = at(atDay(m.joinedAt));
    if (j) j.challengeJoins++;
    if (m.finishedAt) {
      const f = at(atDay(m.finishedAt));
      if (f) f.challengeFinishes++;
    }
  }
  for (const d of diary) {
    const b = at(d.date.toISOString().slice(0, 10));
    if (!b) continue;
    b.active.add(d.userId);
    b.diaryPeople.add(d.userId);
  }
  for (const d of doses) {
    const b = at(new Date(d.date).toISOString().slice(0, 10));
    if (!b) continue;
    b.active.add(d.userId);
    b.dosePeople.add(d.userId);
  }
  for (const c of checkupsDone) {
    const b = at(c.doneOn.toISOString().slice(0, 10));
    if (!b) continue;
    b.active.add(c.userId);
    b.checkups++;
  }
  for (const m of moments) {
    if (m.key.startsWith("week:") && m.notifiedAt) {
      const b = at(atDay(m.notifiedAt));
      if (b) b.weekNotices++;
    }
    if (m.dismissedAt) {
      const b = at(atDay(m.dismissedAt));
      if (b) b.momentsClosed++;
    }
  }
  for (const p of points) {
    const b = at(atDay(p.createdAt));
    if (b && p.points > 0) b.points += p.points;
  }

  const rows = starts.map((s) => {
    const b = by.get(s)!;
    return {
      week: s,
      active: b.active.size,
      tipReaders: b.tipReaders.size,
      quizAnswers: b.quizAnswers,
      helpful: b.helpful,
      challengePeople: b.challengePeople.size,
      challengeJoins: b.challengeJoins,
      challengeFinishes: b.challengeFinishes,
      diaryPeople: b.diaryPeople.size,
      dosePeople: b.dosePeople.size,
      checkups: b.checkups,
      weekNotices: b.weekNotices,
      momentsClosed: b.momentsClosed,
      points: b.points,
    };
  });
  const cur = rows[rows.length - 1]!;
  const prev = rows[rows.length - 2] ?? null;

  const byTemplate = new Map<
    string,
    { started: number; members: number; finished: number; clinic: number }
  >();
  for (const c of challengesAll) {
    const t = byTemplate.get(c.templateKey) ?? {
      started: 0,
      members: 0,
      finished: 0,
      clinic: 0,
    };
    t.started++;
    t.members += c._count.members;
    t.finished += c.members.length;
    if (c.kind === "clinic") t.clinic++;
    byTemplate.set(c.templateKey, t);
  }
  return {
    weeks: rows,
    current: cur,
    previous: prev,
    challenges: [...byTemplate.entries()]
      .map(([key, v]) => ({ key, ...v }))
      .sort((a, b) => b.members - a.members)
      .slice(0, 8),
    tips: tipsTop.map((t) => ({
      id: t.id,
      title: t.title,
      shown: t._count.views,
      helpful: t.views.length,
    })),
  };
}

export type EngagementReport = Awaited<ReturnType<typeof engagementReport>>;
