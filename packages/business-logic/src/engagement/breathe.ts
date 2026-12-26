import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { careHelpersOf, istMinuteOf, personFirstName } from "./daily-checkin";
import { dayLabel, exAddDays, exIstDay } from "./exercises";
import { notifyUser } from "./inbox";

/**
 * Plan O1: a breathing companion for asthma and COPD. The person keeps their
 * action plan (green, amber and red zones), taps how their breathing is each
 * day with reliever puffs, night waking, an optional peak-flow reading and
 * what set it off, checks their inhaler technique and answers a short
 * monthly control check. Nothing here replaces their doctor's advice: amber
 * days point to the action plan and red days to calling for help.
 */

export const BREATHE_CONDITIONS = ["asthma", "copd", "other"] as const;
export type BreatheCondition = (typeof BREATHE_CONDITIONS)[number];

export const BREATHE_INHALERS = ["mdi", "spacer", "dpi", "nebuliser"] as const;
export type BreatheInhaler = (typeof BREATHE_INHALERS)[number];

export const BREATHE_TRIGGERS = [
  "dust",
  "smoke",
  "cold",
  "exercise",
  "pollen",
  "cold_virus",
  "smells",
  "pets",
] as const;
export type BreatheTrigger = (typeof BREATHE_TRIGGERS)[number];

export const BREATHE_FEELS = ["fine", "tight", "bad"] as const;
export type BreatheFeel = (typeof BREATHE_FEELS)[number];

/** Danger signs from the red zone of a standard asthma action plan. */
export const BREATHE_RED_FLAGS = [
  "not_helping",
  "hard_to_talk",
  "blue_lips",
  "breathless_rest",
] as const;
export type BreatheRedFlag = (typeof BREATHE_RED_FLAGS)[number];

export type BreatheZone = "green" | "amber" | "red";

/** Common reliever and preventer names, to fill in with one tap. */
export const BREATHE_RELIEVERS = [
  "Salbutamol (blue) inhaler",
  "Levosalbutamol inhaler",
  "Budesonide-formoterol inhaler",
  "Ipratropium inhaler",
];
export const BREATHE_PREVENTERS = [
  "Budesonide inhaler",
  "Fluticasone inhaler",
  "Budesonide-formoterol inhaler",
  "Fluticasone-salmeterol inhaler",
  "Tiotropium inhaler",
];

/**
 * What each zone means and what to do, in the shape of a standard asthma
 * action plan (GINA, and the National Asthma Education Program). The
 * person's own doctor's notes, when added, show next to these.
 */
export const BREATHE_ZONE_TEXT: Record<
  BreatheZone,
  { means: string; meansHi: string; steps: string[]; stepsHi: string[] }
> = {
  green: {
    means: "Breathing well, sleeping well, doing usual things",
    meansHi: "साँस ठीक, नींद ठीक, रोज़ के काम ठीक",
    steps: [
      "Keep taking your preventer every day, even when you feel well",
      "Keep your reliever with you",
      "Stay away from what sets you off when you can",
    ],
    stepsHi: [
      "ठीक लगने पर भी रोज़ अपनी बचाव वाली दवा लें",
      "राहत वाला इनहेलर साथ रखें",
      "जिन चीज़ों से तकलीफ़ बढ़ती है, उनसे बचें",
    ],
  },
  amber: {
    means:
      "Cough, wheeze or a tight chest, waking at night or needing the reliever more",
    meansHi:
      "खाँसी, सीटी जैसी आवाज़, सीने में जकड़न, रात में जागना या राहत वाले इनहेलर की ज़्यादा ज़रूरत",
    steps: [
      "Use your reliever as your doctor told you",
      "Keep taking your preventer, and follow your doctor's amber notes",
      "If you are no better in a day or two, or need the reliever every few hours, talk to your doctor",
    ],
    stepsHi: [
      "डॉक्टर के बताए अनुसार राहत वाला इनहेलर लें",
      "बचाव वाली दवा जारी रखें और डॉक्टर के निर्देश मानें",
      "एक-दो दिन में आराम न हो या हर कुछ घंटे में इनहेलर लेना पड़े, तो डॉक्टर से बात करें",
    ],
  },
  red: {
    means:
      "Very short of breath, the reliever isn't helping, hard to talk, or lips turning blue",
    meansHi: "बहुत साँस फूलना, इनहेलर से आराम नहीं, बोलने में दिक्कत या होंठ नीले पड़ना",
    steps: [
      "Use your reliever now, as your doctor told you for an attack",
      "Call 108 or go to the nearest hospital now",
      "Sit upright and stay calm. Don't wait to see if it gets better",
    ],
    stepsHi: [
      "दौरे के लिए डॉक्टर के बताए अनुसार अभी राहत वाला इनहेलर लें",
      "अभी 108 पर कॉल करें या नज़दीकी अस्पताल जाएँ",
      "सीधे बैठें और शांत रहें। ठीक होने का इंतज़ार न करें",
    ],
  },
};

/** Inhaler technique, step by step (based on the National Asthma Council's how-to guides). */
export const BREATHE_TECHNIQUE: Record<
  Exclude<BreatheInhaler, "nebuliser">,
  { key: string; text: string; textHi: string }[]
> = {
  mdi: [
    {
      key: "shake",
      text: "Take the cap off and shake the inhaler",
      textHi: "ढक्कन हटाएँ और इनहेलर हिलाएँ",
    },
    {
      key: "out",
      text: "Breathe out gently, away from the inhaler",
      textHi: "इनहेलर से दूर धीरे से साँस छोड़ें",
    },
    {
      key: "seal",
      text: "Put the mouthpiece between your teeth and close your lips around it",
      textHi: "माउथपीस दाँतों के बीच रखें और होंठ बंद करें",
    },
    {
      key: "press",
      text: "Start breathing in slowly and press the canister once",
      textHi: "धीरे-धीरे साँस लेना शुरू करें और एक बार दबाएँ",
    },
    {
      key: "deep",
      text: "Keep breathing in slowly and deeply",
      textHi: "धीरे और गहरी साँस लेते रहें",
    },
    {
      key: "hold",
      text: "Hold your breath for about 10 seconds, then breathe out slowly",
      textHi: "करीब 10 सेकंड साँस रोकें, फिर धीरे से छोड़ें",
    },
    {
      key: "wait",
      text: "Wait 30 seconds before a second puff, and rinse your mouth after a preventer",
      textHi: "दूसरे पफ़ से पहले 30 सेकंड रुकें, बचाव वाली दवा के बाद कुल्ला करें",
    },
  ],
  spacer: [
    {
      key: "shake",
      text: "Take the cap off, shake the inhaler and fit it into the spacer",
      textHi: "ढक्कन हटाएँ, इनहेलर हिलाएँ और स्पेसर में लगाएँ",
    },
    {
      key: "seal",
      text: "Put the spacer mouthpiece in your mouth and seal your lips around it",
      textHi: "स्पेसर का माउथपीस मुँह में रखकर होंठ बंद करें",
    },
    {
      key: "press",
      text: "Press the canister once to fire one puff into the spacer",
      textHi: "एक बार दबाकर एक पफ़ स्पेसर में डालें",
    },
    {
      key: "breaths",
      text: "Breathe in and out normally 4 times through the spacer",
      textHi: "स्पेसर से 4 बार सामान्य साँस लें और छोड़ें",
    },
    {
      key: "repeat",
      text: "Shake again before each extra puff",
      textHi: "हर अगले पफ़ से पहले फिर हिलाएँ",
    },
    {
      key: "clean",
      text: "Wash the spacer once a month and let it dry in the air",
      textHi: "महीने में एक बार स्पेसर धोएँ और हवा में सूखने दें",
    },
  ],
  dpi: [
    {
      key: "load",
      text: "Open and load a dose, keeping the inhaler upright",
      textHi: "इनहेलर सीधा रखकर खोलें और खुराक भरें",
    },
    {
      key: "out",
      text: "Breathe out gently, away from the mouthpiece",
      textHi: "माउथपीस से दूर धीरे से साँस छोड़ें",
    },
    {
      key: "seal",
      text: "Seal your lips around the mouthpiece",
      textHi: "माउथपीस के चारों ओर होंठ बंद करें",
    },
    {
      key: "fast",
      text: "Breathe in fast and deep",
      textHi: "तेज़ और गहरी साँस लें",
    },
    {
      key: "hold",
      text: "Hold your breath for about 10 seconds, then breathe out away from it",
      textHi: "करीब 10 सेकंड साँस रोकें, फिर दूर साँस छोड़ें",
    },
    {
      key: "rinse",
      text: "Close it, and rinse your mouth after a preventer",
      textHi: "बंद करें, बचाव वाली दवा के बाद कुल्ला करें",
    },
  ],
};

/**
 * Monthly control check, the four GINA symptom-control questions about the
 * last 4 weeks. Each "yes" counts 1: 0 is well controlled, 1 to 2 partly,
 * 3 to 4 not well controlled.
 */
export const BREATHE_CONTROL_QS = [
  "day",
  "night",
  "reliever",
  "limit",
] as const;
export type BreatheControlQ = (typeof BREATHE_CONTROL_QS)[number];
export type BreatheControl = "well" | "partly" | "poor";

/** Days with reliever use in the last 7 that suggest a review. */
export const BREATHE_RELIEVER_REVIEW_DAYS = 3;

const bad = (msg: string) =>
  new AuthorizationError("VALIDATION_ERROR", msg, 400);

/** Pure: the zone for one day's answers. */
export function breatheZone(input: {
  feel: string;
  relieverPuffs: number;
  nightWaking: boolean;
  peakFlow: number | null;
  bestPeakFlow: number | null;
  redFlags: string[];
}): BreatheZone {
  const pct =
    input.peakFlow && input.bestPeakFlow
      ? input.peakFlow / input.bestPeakFlow
      : null;
  if (input.redFlags.length || (pct != null && pct < 0.5)) return "red";
  if (
    input.feel !== "fine" ||
    input.nightWaking ||
    input.relieverPuffs >= 4 ||
    (pct != null && pct < 0.8)
  )
    return "amber";
  return "green";
}

/** Pure: control level from the number of "yes" answers. */
export function breatheControl(yes: number): BreatheControl {
  return yes === 0 ? "well" : yes <= 2 ? "partly" : "poor";
}

/** Pure: peak-flow zone limits for a best reading. */
export function peakFlowZones(best: number | null) {
  if (!best) return null;
  return { amber: Math.round(best * 0.8), red: Math.round(best * 0.5) };
}

type DayRow = {
  day: string;
  zone: string;
  relieverPuffs: number;
  nightWaking: boolean;
};

/** Pure: a summary of the last 7 days ending today. */
export function breatheWeek(days: DayRow[], today: string) {
  const from = exAddDays(today, -6);
  const week = days.filter((d) => d.day >= from && d.day <= today);
  return {
    logged: week.length,
    green: week.filter((d) => d.zone === "green").length,
    amber: week.filter((d) => d.zone === "amber").length,
    red: week.filter((d) => d.zone === "red").length,
    relieverDays: week.filter((d) => d.relieverPuffs > 0).length,
    relieverPuffs: week.reduce((s, d) => s + d.relieverPuffs, 0),
    nights: week.filter((d) => d.nightWaking).length,
  };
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

function readInt(raw: unknown, min: number, max: number, msg: string) {
  if (raw == null || raw === "") return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) throw bad(msg);
  return n;
}

async function breatheView(db: PrismaClient, userId: string, now: Date) {
  const today = exIstDay(now);
  const month = today.slice(0, 7);
  const [person, plan, helpers] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    db.breathePlan.findUnique({ where: { userId } }),
    careHelpersOf(db, userId),
  ]);
  const base = {
    firstName: personFirstName(person?.name),
    today,
    todayLabel: dayLabel(today),
    helpers: helpers.map((h) => ({ name: h.name, relation: h.relation })),
    conditions: [...BREATHE_CONDITIONS],
    inhalers: [...BREATHE_INHALERS],
    triggers: [...BREATHE_TRIGGERS],
    feels: [...BREATHE_FEELS],
    redFlags: [...BREATHE_RED_FLAGS],
    relievers: BREATHE_RELIEVERS,
    preventers: BREATHE_PREVENTERS,
    zoneText: BREATHE_ZONE_TEXT,
    controlQs: [...BREATHE_CONTROL_QS],
    emergency: { number: "108", tel: "108" },
  };
  if (!plan)
    return {
      ...base,
      plan: null,
      todayDay: null,
      yesterdayOpen: false,
      week: null,
      reviewHint: false,
      last14: [],
      topTriggers: [],
      technique: null,
      control: null,
      controlDue: false,
      controls: [],
    };
  const [days, controls] = await Promise.all([
    db.breatheDay.findMany({
      where: { userId, day: { gte: exAddDays(today, -60) } },
      orderBy: { day: "desc" },
    }),
    db.breatheControlCheck.findMany({
      where: { userId },
      orderBy: { month: "desc" },
      take: 6,
    }),
  ]);
  const byDay = new Map(days.map((d) => [d.day, d]));
  const todayRow = byDay.get(today) ?? null;
  const week = breatheWeek(days, today);
  const recent = days.filter((d) => d.day >= exAddDays(today, -13));
  const triggerCount = new Map<string, number>();
  for (const d of recent)
    for (const t of d.triggers)
      triggerCount.set(t, (triggerCount.get(t) ?? 0) + 1);
  const startDay = exIstDay(plan.createdAt);
  const thisMonth = controls.find((c) => c.month === month) ?? null;
  const types = plan.inhalers.filter(
    (i): i is Exclude<BreatheInhaler, "nebuliser"> => i !== "nebuliser",
  );
  const techniqueDue =
    !plan.techniqueDay || plan.techniqueDay < exAddDays(today, -30);
  return {
    ...base,
    plan: {
      condition: plan.condition as BreatheCondition,
      reliever: plan.reliever,
      preventer: plan.preventer,
      preventerDose: plan.preventerDose,
      inhalers: plan.inhalers as BreatheInhaler[],
      bestPeakFlow: plan.bestPeakFlow,
      peakZones: peakFlowZones(plan.bestPeakFlow),
      triggers: plan.triggers as BreatheTrigger[],
      amberNote: plan.amberNote,
      redNote: plan.redNote,
      doctorPhone: plan.doctorPhone,
      redAlerts: plan.redAlerts,
      status: plan.status as "active" | "ended",
      startLabel: dayLabel(startDay),
    },
    todayDay: todayRow
      ? {
          feel: todayRow.feel as BreatheFeel,
          zone: todayRow.zone as BreatheZone,
          relieverPuffs: todayRow.relieverPuffs,
          nightWaking: todayRow.nightWaking,
          peakFlow: todayRow.peakFlow,
          redFlags: todayRow.redFlags as BreatheRedFlag[],
          triggers: todayRow.triggers as BreatheTrigger[],
          note: todayRow.note,
        }
      : null,
    yesterdayOpen:
      exAddDays(today, -1) >= startDay && !byDay.has(exAddDays(today, -1)),
    week,
    reviewHint: week.relieverDays >= BREATHE_RELIEVER_REVIEW_DAYS,
    last14: Array.from({ length: 14 }, (_, i) => {
      const day = exAddDays(today, i - 13);
      const r = byDay.get(day);
      return {
        day,
        label: dayLabel(day),
        state: (r
          ? r.zone
          : day < startDay
            ? "before"
            : day === today
              ? "open"
              : "blank") as "before" | "open" | "blank" | BreatheZone,
        puffs: r?.relieverPuffs ?? null,
      };
    }),
    topTriggers: [...triggerCount.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([key, count]) => ({ key: key as BreatheTrigger, count })),
    technique: {
      types,
      guides: types.map((t) => ({ type: t, steps: BREATHE_TECHNIQUE[t] })),
      lastType: plan.techniqueType,
      lastDay: plan.techniqueDay,
      lastLabel: plan.techniqueDay ? dayLabel(plan.techniqueDay) : null,
      lastMissed: plan.techniqueMissed,
      due: techniqueDue,
    },
    control: thisMonth
      ? {
          month: thisMonth.month,
          score: thisMonth.score,
          level: breatheControl(thisMonth.score),
          answers: thisMonth.answers as Record<BreatheControlQ, boolean>,
        }
      : null,
    controlDue: !thisMonth,
    controls: controls.map((c) => ({
      month: c.month,
      score: c.score,
      level: breatheControl(c.score),
    })),
  };
}

export type BreatheView = Awaited<ReturnType<typeof breatheView>>;

export async function myBreathe(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  return breatheView(db, userId, now);
}

export type BreatheAction = {
  action?: unknown;
  condition?: unknown;
  reliever?: unknown;
  preventer?: unknown;
  preventerDose?: unknown;
  inhalers?: unknown;
  bestPeakFlow?: unknown;
  triggers?: unknown;
  amberNote?: unknown;
  redNote?: unknown;
  doctorPhone?: unknown;
  day?: unknown;
  feel?: unknown;
  relieverPuffs?: unknown;
  nightWaking?: unknown;
  peakFlow?: unknown;
  redFlags?: unknown;
  note?: unknown;
  redAlerts?: unknown;
  type?: unknown;
  done?: unknown;
  answers?: unknown;
};

/** Make or change the breathing plan for `userId`. */
export async function setupBreathePlan(
  db: PrismaClient,
  userId: string,
  input: BreatheAction,
) {
  const condition = String(input.condition ?? "");
  if (!(BREATHE_CONDITIONS as readonly string[]).includes(condition))
    throw bad("Pick asthma, COPD or other.");
  const reliever = text(input.reliever, 80);
  if (!reliever) throw bad("Add the name of your reliever inhaler.");
  const inhalers = pick(input.inhalers, BREATHE_INHALERS);
  if (!inhalers.length) throw bad("Pick the kind of inhaler you use.");
  const phone = text(input.doctorPhone, 20);
  if (phone && !/^[+\d][\d\s-]{5,18}$/.test(phone))
    throw bad("Use digits for your doctor's phone number.");
  const data = {
    condition,
    reliever,
    preventer: text(input.preventer, 80),
    preventerDose: text(input.preventerDose, 80),
    inhalers,
    bestPeakFlow: readInt(
      input.bestPeakFlow,
      50,
      900,
      "Best peak flow: use a number from 50 to 900.",
    ),
    triggers: pick(input.triggers, BREATHE_TRIGGERS),
    amberNote: text(input.amberNote, 300),
    redNote: text(input.redNote, 300),
    doctorPhone: phone,
    status: "active",
  };
  await db.breathePlan.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });
}

async function logDay(
  db: PrismaClient,
  userId: string,
  input: BreatheAction,
  today: string,
  now: Date,
) {
  const plan = await db.breathePlan.findUnique({ where: { userId } });
  if (!plan || plan.status !== "active")
    throw bad("Set up your breathing plan first.");
  const day = input.day == null || input.day === "" ? today : String(input.day);
  if (day !== today && day !== exAddDays(today, -1))
    throw bad("You can note today or yesterday.");
  const feel = String(input.feel ?? "");
  if (!(BREATHE_FEELS as readonly string[]).includes(feel))
    throw bad("Pick how your breathing is.");
  const relieverPuffs =
    readInt(input.relieverPuffs, 0, 40, "Reliever puffs: 0 to 40.") ?? 0;
  const peakFlow = readInt(
    input.peakFlow,
    50,
    900,
    "Peak flow: use a number from 50 to 900.",
  );
  const nightWaking = input.nightWaking === true;
  const redFlags = pick(input.redFlags, BREATHE_RED_FLAGS);
  const zone = breatheZone({
    feel,
    relieverPuffs,
    nightWaking,
    peakFlow,
    bestPeakFlow: plan.bestPeakFlow,
    redFlags,
  });
  const row = {
    feel,
    zone,
    relieverPuffs,
    nightWaking,
    peakFlow,
    redFlags,
    triggers: pick(input.triggers, BREATHE_TRIGGERS),
    note: text(input.note, 300),
  };
  const before = await db.breatheDay.findUnique({
    where: { userId_day: { userId, day } },
    select: { zone: true },
  });
  await db.breatheDay.upsert({
    where: { userId_day: { userId, day } },
    create: { userId, day, ...row },
    update: row,
  });
  // A red day reaches linked family only if the person turned that on, once per day.
  if (
    zone === "red" &&
    plan.redAlerts &&
    before?.zone !== "red" &&
    (await claim(db, userId, `bral:${userId}:${today}`, now))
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
          title: `${who} noted a hard breathing day`,
          body: `${who} marked the red zone of their breathing plan ${day === today ? "today" : "yesterday"}. Please check on them. If they are very short of breath, call 108.`,
          href: `/patient/caring/${h.linkId}`,
        },
        { now, push: true },
      ).catch(() => null);
  }
}

async function technique(
  db: PrismaClient,
  userId: string,
  input: BreatheAction,
  today: string,
) {
  const plan = await db.breathePlan.findUnique({ where: { userId } });
  if (!plan) throw bad("Set up your breathing plan first.");
  const type = String(input.type ?? "");
  const steps = BREATHE_TECHNIQUE[type as keyof typeof BREATHE_TECHNIQUE];
  if (!steps) throw bad("Pick the inhaler you checked.");
  const done = new Set(
    pick(
      input.done,
      steps.map((s) => s.key),
    ),
  );
  await db.breathePlan.update({
    where: { userId },
    data: {
      techniqueType: type,
      techniqueDay: today,
      techniqueMissed: steps.filter((s) => !done.has(s.key)).map((s) => s.key),
    },
  });
}

async function controlCheck(
  db: PrismaClient,
  userId: string,
  input: BreatheAction,
  today: string,
) {
  const plan = await db.breathePlan.findUnique({ where: { userId } });
  if (!plan) throw bad("Set up your breathing plan first.");
  const raw = (input.answers ?? {}) as Record<string, unknown>;
  const answers = {} as Record<BreatheControlQ, boolean>;
  for (const q of BREATHE_CONTROL_QS) {
    if (typeof raw[q] !== "boolean") throw bad("Answer all four questions.");
    answers[q] = raw[q] as boolean;
  }
  const score = Object.values(answers).filter(Boolean).length;
  const month = today.slice(0, 7);
  await db.breatheControlCheck.upsert({
    where: { userId_month: { userId, month } },
    create: { userId, month, day: today, score, answers },
    update: { day: today, score, answers },
  });
}

/**
 * `{ action: "setup", condition, reliever, preventer?, preventerDose?, inhalers, bestPeakFlow?, triggers?, amberNote?, redNote?, doctorPhone? }`,
 * `{ action: "day", day?, feel, relieverPuffs?, nightWaking?, peakFlow?, redFlags?, triggers?, note? }`,
 * `{ action: "technique", type, done }`, `{ action: "control", answers }`,
 * `{ action: "settings", redAlerts }` or `{ action: "end" }`.
 */
export async function updateMyBreathe(
  db: PrismaClient,
  userId: string,
  input: BreatheAction,
  now = new Date(),
) {
  const today = exIstDay(now);
  switch (input?.action) {
    case "setup":
      await setupBreathePlan(db, userId, input);
      break;
    case "day":
      await logDay(db, userId, input, today, now);
      break;
    case "technique":
      await technique(db, userId, input, today);
      break;
    case "control":
      await controlCheck(db, userId, input, today);
      break;
    case "settings": {
      if (typeof input.redAlerts !== "boolean") throw bad("Nothing to change.");
      const r = await db.breathePlan.updateMany({
        where: { userId },
        data: { redAlerts: input.redAlerts },
      });
      if (!r.count) throw bad("Set up your breathing plan first.");
      break;
    }
    case "end": {
      const r = await db.breathePlan.updateMany({
        where: { userId },
        data: { status: "ended" },
      });
      if (!r.count) throw bad("Set up your breathing plan first.");
      break;
    }
    default:
      throw bad("Unknown action.");
  }
  return breatheView(db, userId, now);
}

async function claim(db: PrismaClient, userId: string, key: string, now: Date) {
  const r = await db.patientMoment.createMany({
    data: [{ userId, key, notifiedAt: now }],
    skipDuplicates: true,
  });
  return r.count > 0;
}

/** Monday of the India week holding `day`, yyyy-mm-dd. */
function weekOf(day: string) {
  const dow = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
  return exAddDays(day, -dow);
}

/**
 * Sweep step, 10 am to 7 pm India time, at most one note per person per run:
 * - reliever used on 3 or more of the last 7 days: once a week, a nudge to
 *   talk to the doctor about a review;
 * - from the 1st of each month: the monthly control check, once;
 * - technique not checked in 30 days: once a month, a reminder.
 */
export async function sendBreatheNotes(db: PrismaClient, now = new Date()) {
  const minute = istMinuteOf(now);
  if (minute < 10 * 60 || minute >= 19 * 60) return { breatheNotes: 0 };
  const today = exIstDay(now);
  const month = today.slice(0, 7);
  const plans = await db.breathePlan.findMany({
    where: { status: "active" },
    take: 5000,
  });
  if (!plans.length) return { breatheNotes: 0 };
  const ids = plans.map((p) => p.userId);
  const [days, checks] = await Promise.all([
    db.breatheDay.findMany({
      where: { userId: { in: ids }, day: { gte: exAddDays(today, -6) } },
      select: {
        userId: true,
        day: true,
        zone: true,
        relieverPuffs: true,
        nightWaking: true,
      },
    }),
    db.breatheControlCheck.findMany({
      where: { userId: { in: ids }, month },
      select: { userId: true },
    }),
  ]);
  const checked = new Set(checks.map((c) => c.userId));
  let sent = 0;
  for (const plan of plans) {
    const week = breatheWeek(
      days.filter((d) => d.userId === plan.userId),
      today,
    );
    const startDay = exIstDay(plan.createdAt);
    if (
      week.relieverDays >= BREATHE_RELIEVER_REVIEW_DAYS &&
      (await claim(db, plan.userId, `brv:${plan.id}:${weekOf(today)}`, now))
    ) {
      await notifyUser(
        db,
        {
          userId: plan.userId,
          kind: "health",
          title: "Your reliever was needed often this week",
          body: `You used it on ${week.relieverDays} of the last 7 days. That can mean your breathing could be better controlled. It's worth talking to your doctor about a review.`,
          href: "/patient/breathe",
        },
        { now, push: true },
      ).catch(() => null);
      sent++;
      continue;
    }
    if (
      !checked.has(plan.userId) &&
      startDay < today &&
      (await claim(db, plan.userId, `bcc:${plan.id}:${month}`, now))
    ) {
      await notifyUser(
        db,
        {
          userId: plan.userId,
          kind: "reminder",
          title: "Your monthly breathing check",
          body: "Four quick questions about the last 4 weeks. It shows how well your breathing is controlled.",
          href: "/patient/breathe",
        },
        { now, push: false },
      ).catch(() => null);
      sent++;
      continue;
    }
    const usesInhaler = plan.inhalers.some((i) => i !== "nebuliser");
    if (
      usesInhaler &&
      startDay <= exAddDays(today, -7) &&
      (!plan.techniqueDay || plan.techniqueDay < exAddDays(today, -30)) &&
      (await claim(db, plan.userId, `btq:${plan.id}:${month}`, now))
    ) {
      await notifyUser(
        db,
        {
          userId: plan.userId,
          kind: "reminder",
          title: "Check your inhaler technique",
          body: "Most people miss a step without knowing. Go through the steps once: it takes a minute.",
          href: "/patient/breathe",
        },
        { now, push: false },
      ).catch(() => null);
      sent++;
    }
  }
  return { breatheNotes: sent };
}
