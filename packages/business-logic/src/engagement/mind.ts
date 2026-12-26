import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { careHelpersOf, istMinuteOf, personFirstName } from "./daily-checkin";
import { dayLabel, exAddDays, exIstDay } from "./exercises";
import { notifyUser } from "./inbox";

/**
 * Plan P1: Calm mind, a mood and sleep companion. The person taps how they
 * feel each day (five faces, a few tags and a note), notes last night's
 * sleep, answers the two-week check (PHQ-2 for low mood and GAD-2 for worry)
 * and can use calm tools: a breathing timer, a grounding exercise and sleep
 * tips. It is a self-care diary, not a diagnosis: a high check score points
 * gently to a doctor visit, and a very hard day shows the Tele-MANAS helpline.
 * Mood details stay private; family hear only of a very hard day, and only if
 * the person turns that on.
 */

export const MIND_MOODS = [1, 2, 3, 4, 5] as const;
export type MindMood = (typeof MIND_MOODS)[number];

export const MIND_TAGS = [
  "work",
  "family",
  "health",
  "money",
  "sleep",
  "study",
  "friends",
  "lonely",
] as const;
export type MindTag = (typeof MIND_TAGS)[number];

export const MIND_RESTED = ["tired", "okay", "fresh"] as const;
export type MindRested = (typeof MIND_RESTED)[number];

/** PHQ-2 (low mood) and GAD-2 (worry): "over the last 2 weeks, how often…". */
export const MIND_CHECK_QS = ["phq1", "phq2", "gad1", "gad2"] as const;
export type MindCheckQ = (typeof MIND_CHECK_QS)[number];
/** A score of 3 or more on either pair suggests talking to a doctor. */
export const MIND_CHECK_CUTOFF = 3;
export const MIND_CHECK_DAYS = 14;
export type MindCheckLevel = "fine" | "mood" | "worry" | "both";

/** Tele-MANAS, India's free 24-hour mental health helpline. */
export const MIND_HELPLINE = {
  name: "Tele-MANAS",
  number: "14416",
  tel: "14416",
} as const;

/** Breathing timer patterns, in seconds per phase. */
export const MIND_BREATHING = [
  {
    key: "box",
    phases: [
      { phase: "in", secs: 4 },
      { phase: "hold", secs: 4 },
      { phase: "out", secs: 4 },
      { phase: "hold", secs: 4 },
    ],
  },
  {
    key: "478",
    phases: [
      { phase: "in", secs: 4 },
      { phase: "hold", secs: 7 },
      { phase: "out", secs: 8 },
    ],
  },
] as const;

/** The 5-4-3-2-1 grounding exercise. */
export const MIND_GROUNDING = [
  {
    count: 5,
    text: "Look around and name 5 things you can see",
    textHi: "आस-पास देखें और 5 चीज़ें बताएँ जो आपको दिख रही हैं",
  },
  {
    count: 4,
    text: "Notice 4 things you can feel, like your feet on the floor",
    textHi: "4 चीज़ें महसूस करें, जैसे ज़मीन पर अपने पैर",
  },
  {
    count: 3,
    text: "Listen for 3 sounds around you",
    textHi: "अपने आस-पास की 3 आवाज़ें सुनें",
  },
  {
    count: 2,
    text: "Find 2 things you can smell",
    textHi: "2 चीज़ें पहचानें जिनकी खुशबू आ रही है",
  },
  {
    count: 1,
    text: "Name 1 thing you can taste, or take one slow sip of water",
    textHi: "1 स्वाद पहचानें, या धीरे से पानी का एक घूँट लें",
  },
];

/** Plain sleep habit tips. */
export const MIND_SLEEP_TIPS = [
  {
    text: "Go to bed and get up at about the same time every day, weekends too",
    textHi: "रोज़ लगभग एक ही समय पर सोएँ और उठें, छुट्टी के दिन भी",
  },
  {
    text: "Put the phone away 30 minutes before bed",
    textHi: "सोने से 30 मिनट पहले फ़ोन दूर रख दें",
  },
  {
    text: "No tea, coffee or cola after 4 in the afternoon",
    textHi: "शाम 4 बजे के बाद चाय, कॉफ़ी या कोला न लें",
  },
  {
    text: "Keep the room dark, quiet and a little cool",
    textHi: "कमरा अंधेरा, शांत और थोड़ा ठंडा रखें",
  },
  {
    text: "Some daylight and a walk in the morning help you sleep at night",
    textHi: "सुबह थोड़ी धूप और सैर से रात में नींद अच्छी आती है",
  },
  {
    text: "If you can't sleep after 20 minutes, get up, sit somewhere quiet and come back when sleepy",
    textHi: "20 मिनट में नींद न आए, तो उठकर शांत जगह बैठें और नींद आने पर लौटें",
  },
];

const bad = (msg: string) =>
  new AuthorizationError("VALIDATION_ERROR", msg, 400);

/** Minutes since midnight for "HH:MM", or null. */
export function hhmm(raw: unknown): number | null {
  if (typeof raw !== "string") return null;
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(raw.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** Pure: minutes asleep from bedtime to wake time, across midnight. */
export function sleepMinutes(bed: number, wake: number) {
  return (wake - bed + 1440) % 1440;
}

/** Pure: the check level for PHQ-2 and GAD-2 scores. */
export function mindCheckLevel(phq: number, gad: number): MindCheckLevel {
  const m = phq >= MIND_CHECK_CUTOFF;
  const w = gad >= MIND_CHECK_CUTOFF;
  return m && w ? "both" : m ? "mood" : w ? "worry" : "fine";
}

type DayRow = {
  day: string;
  mood: number;
  bedtime: string | null;
  sleepMinutes: number | null;
  rested: string | null;
};

/** Pure: a summary of the 7 days ending today. */
export function mindWeek(days: DayRow[], today: string) {
  const from = exAddDays(today, -6);
  const week = days.filter((d) => d.day >= from && d.day <= today);
  const nights = week.filter((d) => d.sleepMinutes != null);
  // Bedtimes measured from 6 pm, so 23:30 and 00:30 sit an hour apart.
  const beds = week
    .map((d) => hhmm(d.bedtime))
    .filter((m): m is number => m != null)
    .map((m) => (m - 18 * 60 + 1440) % 1440);
  const spread =
    beds.length >= 3 ? Math.max(...beds) - Math.min(...beds) : null;
  return {
    logged: week.length,
    avgMood: week.length
      ? Math.round((week.reduce((s, d) => s + d.mood, 0) / week.length) * 10) /
        10
      : null,
    lowDays: week.filter((d) => d.mood <= 2).length,
    goodDays: week.filter((d) => d.mood >= 4).length,
    nights: nights.length,
    sleepAvg: nights.length
      ? Math.round(
          nights.reduce((s, d) => s + d.sleepMinutes!, 0) / nights.length,
        )
      : null,
    tiredDays: week.filter((d) => d.rested === "tired").length,
    bedSpread: spread,
    regular: spread == null ? null : spread <= 60,
  };
}

/** Pure: why to show the help card, or null. */
export function mindHelpReason(
  days: { day: string; mood: number }[],
  lastCheck: { phqScore: number; gadScore: number; day: string } | null,
  today: string,
): "veryLow" | "lowRun" | "check" | null {
  const byDay = new Map(days.map((d) => [d.day, d.mood]));
  const t = byDay.get(today);
  if (t === 1) return "veryLow";
  // Three noted days in a row at "low" or below, ending today or yesterday.
  const end = t == null ? 1 : 0;
  const run = [0, 1, 2].map((i) => byDay.get(exAddDays(today, -(end + i))));
  if (run.every((m) => m != null && m <= 2)) return "lowRun";
  if (
    lastCheck &&
    lastCheck.day >= exAddDays(today, -MIND_CHECK_DAYS) &&
    mindCheckLevel(lastCheck.phqScore, lastCheck.gadScore) !== "fine"
  )
    return "check";
  return null;
}

function pick<T extends string>(raw: unknown, allowed: readonly T[]): T[] {
  if (!Array.isArray(raw)) return [];
  const ok = new Set<string>(allowed);
  return [...new Set(raw.map(String))].filter((x): x is T => ok.has(x));
}

function text(raw: unknown, max: number) {
  return typeof raw === "string" && raw.trim()
    ? raw.trim().slice(0, max)
    : null;
}

async function mindView(db: PrismaClient, userId: string, now: Date) {
  const today = exIstDay(now);
  const [person, plan, helpers, days, checks] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    db.mindPlan.findUnique({ where: { userId } }),
    careHelpersOf(db, userId),
    db.mindDay.findMany({
      where: { userId, day: { gte: exAddDays(today, -60) } },
      orderBy: { day: "desc" },
    }),
    db.mindCheck.findMany({
      where: { userId },
      orderBy: { day: "desc" },
      take: 6,
    }),
  ]);
  const byDay = new Map(days.map((d) => [d.day, d]));
  const t = byDay.get(today) ?? null;
  // The companion starts at the earlier of the first note and the settings row.
  const firstDay = days.length ? days[days.length - 1]!.day : today;
  const planDay = plan ? exIstDay(plan.createdAt) : today;
  const startDay = firstDay < planDay ? firstDay : planDay;
  const last = checks[0] ?? null;
  const tagCount = new Map<string, number>();
  for (const d of days.filter((x) => x.day >= exAddDays(today, -29)))
    for (const tag of d.tags) tagCount.set(tag, (tagCount.get(tag) ?? 0) + 1);
  const checkRow = (c: (typeof checks)[number]) => ({
    day: c.day,
    dayLabel: dayLabel(c.day),
    phqScore: c.phqScore,
    gadScore: c.gadScore,
    level: mindCheckLevel(c.phqScore, c.gadScore),
  });
  return {
    firstName: personFirstName(person?.name),
    today,
    todayLabel: dayLabel(today),
    yesterday: exAddDays(today, -1),
    yesterdayLabel: dayLabel(exAddDays(today, -1)),
    helpers: helpers.map((h) => ({ name: h.name, relation: h.relation })),
    moods: [...MIND_MOODS],
    tags: [...MIND_TAGS],
    rested: [...MIND_RESTED],
    checkQs: [...MIND_CHECK_QS],
    checkCutoff: MIND_CHECK_CUTOFF,
    helpline: MIND_HELPLINE,
    breathing: MIND_BREATHING,
    grounding: MIND_GROUNDING,
    sleepTips: MIND_SLEEP_TIPS,
    settings: {
      started: plan != null,
      reminderTime: plan?.reminderTime ?? null,
      familyAlerts: plan?.familyAlerts ?? false,
      shareDoctors: plan?.shareDoctors ?? false,
      shareFamily: plan?.shareFamily ?? false,
      startLabel: plan ? dayLabel(startDay) : null,
    },
    todayDay: t
      ? {
          mood: t.mood as MindMood,
          tags: t.tags as MindTag[],
          note: t.note,
          bedtime: t.bedtime,
          wakeTime: t.wakeTime,
          sleepMinutes: t.sleepMinutes,
          rested: t.rested as MindRested | null,
        }
      : null,
    yesterdayOpen:
      plan != null &&
      exAddDays(today, -1) >= startDay &&
      !byDay.has(exAddDays(today, -1)),
    week: mindWeek(days, today),
    last30: Array.from({ length: 30 }, (_, i) => {
      const day = exAddDays(today, i - 29);
      const r = byDay.get(day);
      return {
        day,
        label: dayLabel(day),
        mood: (r?.mood ?? null) as MindMood | null,
        state: (r
          ? "mood"
          : day < startDay
            ? "before"
            : day === today
              ? "open"
              : "blank") as "mood" | "before" | "open" | "blank",
      };
    }),
    topTags: [...tagCount.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([key, count]) => ({ key: key as MindTag, count })),
    lastCheck: last ? checkRow(last) : null,
    checkDue:
      plan != null && (!last || last.day <= exAddDays(today, -MIND_CHECK_DAYS)),
    checks: checks.map(checkRow),
    help: mindHelpReason(days, last, today),
  };
}

export type MindView = Awaited<ReturnType<typeof mindView>>;

export async function myMind(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  return mindView(db, userId, now);
}

export type MindAction = {
  action?: unknown;
  day?: unknown;
  mood?: unknown;
  tags?: unknown;
  note?: unknown;
  bedtime?: unknown;
  wakeTime?: unknown;
  rested?: unknown;
  answers?: unknown;
  reminderTime?: unknown;
  familyAlerts?: unknown;
  shareDoctors?: unknown;
  shareFamily?: unknown;
};

async function ensurePlan(db: PrismaClient, userId: string) {
  return db.mindPlan.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });
}

async function logDay(
  db: PrismaClient,
  userId: string,
  input: MindAction,
  today: string,
  now: Date,
) {
  const plan = await ensurePlan(db, userId);
  const day = input.day == null || input.day === "" ? today : String(input.day);
  if (day !== today && day !== exAddDays(today, -1))
    throw bad("You can note today or yesterday.");
  const mood = Number(input.mood);
  if (!(MIND_MOODS as readonly number[]).includes(mood))
    throw bad("Pick how you feel.");
  const bedRaw = input.bedtime ?? null;
  const wakeRaw = input.wakeTime ?? null;
  const bed = hhmm(bedRaw);
  const wake = hhmm(wakeRaw);
  if ((bedRaw && bed == null) || (wakeRaw && wake == null))
    throw bad("Use a time like 22:30.");
  if ((bed == null) !== (wake == null))
    throw bad("Add both the time you slept and the time you woke.");
  let slept: number | null = null;
  if (bed != null && wake != null) {
    slept = sleepMinutes(bed, wake);
    if (slept < 60 || slept > 16 * 60)
      throw bad("Check your sleep and wake times.");
  }
  const rested = String(input.rested ?? "");
  const row = {
    mood,
    tags: pick(input.tags, MIND_TAGS),
    note: text(input.note, 300),
    bedtime: bed != null ? String(bedRaw).trim() : null,
    wakeTime: wake != null ? String(wakeRaw).trim() : null,
    sleepMinutes: slept,
    rested: (MIND_RESTED as readonly string[]).includes(rested) ? rested : null,
  };
  const before = await db.mindDay.findUnique({
    where: { userId_day: { userId, day } },
    select: { mood: true },
  });
  await db.mindDay.upsert({
    where: { userId_day: { userId, day } },
    create: { userId, day, ...row },
    update: row,
  });
  // A very hard day reaches linked family only if the person turned that on, once a day.
  if (
    mood === 1 &&
    plan.familyAlerts &&
    before?.mood !== 1 &&
    (await claim(db, userId, `mdal:${userId}:${today}`, now))
  ) {
    const helpers = await careHelpersOf(db, userId);
    if (!helpers.length) return;
    const person = await db.user.findUnique({
      where: { id: userId },
      select: { name: true },
    });
    const who = personFirstName(person?.name);
    for (const h of helpers)
      await notifyUser(
        db,
        {
          userId: h.userId,
          kind: "health",
          title: `${who} is having a hard day`,
          body: `${who} asked us to let you know when a day feels very hard. A kind call or a visit may help. Tele-MANAS (14416) is free to call any time.`,
          href: `/patient/caring/${h.linkId}`,
        },
        { now, push: true },
      ).catch(() => null);
  }
}

async function check(
  db: PrismaClient,
  userId: string,
  input: MindAction,
  today: string,
) {
  await ensurePlan(db, userId);
  const raw = (input.answers ?? {}) as Record<string, unknown>;
  const answers = {} as Record<MindCheckQ, number>;
  for (const q of MIND_CHECK_QS) {
    const n = Number(raw[q]);
    if (!Number.isInteger(n) || n < 0 || n > 3)
      throw bad("Answer all four questions.");
    answers[q] = n;
  }
  const phqScore = answers.phq1 + answers.phq2;
  const gadScore = answers.gad1 + answers.gad2;
  await db.mindCheck.upsert({
    where: { userId_day: { userId, day: today } },
    create: { userId, day: today, answers, phqScore, gadScore },
    update: { answers, phqScore, gadScore },
  });
}

/**
 * `{ action: "day", day?, mood, tags?, note?, bedtime?, wakeTime?, rested? }`,
 * `{ action: "check", answers: { phq1, phq2, gad1, gad2 } }` or
 * `{ action: "settings", reminderTime?, familyAlerts?, shareDoctors?, shareFamily? }`.
 */
export async function updateMyMind(
  db: PrismaClient,
  userId: string,
  input: MindAction,
  now = new Date(),
) {
  const today = exIstDay(now);
  switch (input?.action) {
    case "day":
      await logDay(db, userId, input, today, now);
      break;
    case "check":
      await check(db, userId, input, today);
      break;
    case "settings": {
      const data: {
        reminderTime?: string | null;
        familyAlerts?: boolean;
        shareDoctors?: boolean;
        shareFamily?: boolean;
      } = {};
      if ("reminderTime" in input) {
        if (input.reminderTime == null || input.reminderTime === "")
          data.reminderTime = null;
        else if (hhmm(input.reminderTime) == null)
          throw bad("Use a time like 21:00.");
        else data.reminderTime = String(input.reminderTime).trim();
      }
      if (typeof input.familyAlerts === "boolean")
        data.familyAlerts = input.familyAlerts;
      if (typeof input.shareDoctors === "boolean")
        data.shareDoctors = input.shareDoctors;
      if (typeof input.shareFamily === "boolean")
        data.shareFamily = input.shareFamily;
      if (!Object.keys(data).length) throw bad("Nothing to change.");
      await db.mindPlan.upsert({
        where: { userId },
        create: { userId, ...data },
        update: data,
      });
      break;
    }
    default:
      throw bad("Unknown action.");
  }
  return mindView(db, userId, now);
}

async function claim(db: PrismaClient, userId: string, key: string, now: Date) {
  const r = await db.patientMoment.createMany({
    data: [{ userId, key, notifiedAt: now }],
    skipDuplicates: true,
  });
  return r.count > 0;
}

/**
 * Sweep step, at most one note per person per run:
 * - the daily reminder in the hour after the time the person picked, if the
 *   day isn't noted yet;
 * - 10 am to 7 pm, the two-week check once it is due (after 5 noted days).
 */
export async function sendMindNotes(db: PrismaClient, now = new Date()) {
  const minute = istMinuteOf(now);
  const today = exIstDay(now);
  const plans = await db.mindPlan.findMany({ take: 5000 });
  if (!plans.length) return { mindNotes: 0 };
  const ids = plans.map((p) => p.userId);
  const [todays, counts, lastChecks] = await Promise.all([
    db.mindDay.findMany({
      where: { userId: { in: ids }, day: today },
      select: { userId: true },
    }),
    db.mindDay.groupBy({
      by: ["userId"],
      where: { userId: { in: ids } },
      _count: { _all: true },
    }),
    db.mindCheck.groupBy({
      by: ["userId"],
      where: { userId: { in: ids } },
      _max: { day: true },
    }),
  ]);
  const noted = new Set(todays.map((d) => d.userId));
  const count = new Map(counts.map((c) => [c.userId, c._count._all]));
  const lastCheck = new Map(lastChecks.map((c) => [c.userId, c._max.day]));
  let sent = 0;
  for (const p of plans) {
    const rem = hhmm(p.reminderTime);
    if (
      rem != null &&
      minute >= rem &&
      minute < rem + 60 &&
      !noted.has(p.userId) &&
      (await claim(db, p.userId, `mdr:${p.userId}:${today}`, now))
    ) {
      await notifyUser(
        db,
        {
          userId: p.userId,
          kind: "reminder",
          title: "How are you feeling today?",
          body: "One tap for your mood and a line about last night's sleep.",
          href: "/patient/mind",
        },
        { now, push: true },
      ).catch(() => null);
      sent++;
      continue;
    }
    const last = lastCheck.get(p.userId) ?? null;
    if (
      minute >= 10 * 60 &&
      minute < 19 * 60 &&
      (count.get(p.userId) ?? 0) >= 5 &&
      (!last || last <= exAddDays(today, -MIND_CHECK_DAYS)) &&
      (await claim(db, p.userId, `mck:${p.userId}:${last ?? "none"}`, now))
    ) {
      await notifyUser(
        db,
        {
          userId: p.userId,
          kind: "reminder",
          title: "Your two-week check",
          body: "Four short questions about the last 2 weeks. Your answers stay private.",
          href: "/patient/mind",
        },
        { now, push: false },
      ).catch(() => null);
      sent++;
    }
  }
  return { mindNotes: sent };
}
