import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { careHelpersOf, istMinuteOf, personFirstName } from "./daily-checkin";
import {
  EXERCISE_AREAS,
  EXERCISES,
  exerciseByKey,
  exerciseTemplate,
  type ExerciseArea,
} from "./exercise-library";
import { dayLabel, doseLabel, exAddDays, exIstDay } from "./exercises";
import { notifyUser } from "./inbox";

/**
 * Plan R1: Easy joints, a companion for joint and back pain. The person picks
 * the joints that trouble them and what makes the pain worse, notes each day
 * how it feels on a 0 to 10 picture scale with morning stiffness and walking,
 * and gets a short daily set of home exercises from the exercise library with
 * a "done today" tick. The week shows the average pain, the best and hardest
 * day and the trend against the week before, with a 14-day strip and a
 * 30-day chart. Warning signs ask them to see a doctor (today for the most
 * urgent ones), a flare plan shows on hard days, and comfort tips match the
 * chosen joints. Linked family hear of a run of hard days or a warning sign
 * only if the person turns that on, and never the numbers.
 */

export const JT_AREAS = [
  "knee",
  "back",
  "neck",
  "shoulder",
  "hip",
  "ankle",
] as const;
export type JtArea = (typeof JT_AREAS)[number];

/** The joints to pick from, with English and Hindi names from the exercise library. */
export const JT_AREA_LIST = EXERCISE_AREAS.filter((a) =>
  (JT_AREAS as readonly string[]).includes(a.key),
).map((a) => ({
  key: a.key as JtArea,
  label: a.label,
  labelHi: a.labelHi,
}));

/** What makes the pain worse, in English and Hindi. */
export const JT_WORSE = [
  { key: "stairs", text: "Stairs", textHi: "सीढ़ियाँ" },
  { key: "sitting", text: "Sitting long", textHi: "देर तक बैठना" },
  { key: "standing", text: "Standing long", textHi: "देर तक खड़े रहना" },
  { key: "walking", text: "Walking", textHi: "चलना" },
  { key: "bending", text: "Bending or lifting", textHi: "झुकना या उठाना" },
  { key: "morning", text: "Mornings", textHi: "सुबह के समय" },
  { key: "cold", text: "Cold weather", textHi: "ठंडा मौसम" },
] as const;
export type JtWorse = (typeof JT_WORSE)[number]["key"];

export const JT_STIFFNESS = ["none", "short", "long"] as const;
export type JtStiffness = (typeof JT_STIFFNESS)[number];
export const JT_WALK = ["easy", "some", "hard"] as const;
export type JtWalk = (typeof JT_WALK)[number];

export type JtBand = "mild" | "moderate" | "severe";

/** Warning signs. `today` ones need a doctor the same day. */
export const JT_RED_FLAGS = [
  {
    key: "hot",
    today: false,
    text: "Hot, red or very swollen joint",
    textHi: "जोड़ गरम, लाल या बहुत सूजा हुआ",
  },
  {
    key: "fever",
    today: false,
    text: "Fever with the pain",
    textHi: "दर्द के साथ बुखार",
  },
  {
    key: "numb",
    today: true,
    text: "Numbness, tingling or weakness in an arm or leg",
    textHi: "हाथ या पैर में सुन्नपन, झनझनाहट या कमज़ोरी",
  },
  {
    key: "bladder",
    today: true,
    text: "Trouble passing urine or stool with back pain",
    textHi: "कमर दर्द के साथ पेशाब या शौच में दिक्कत",
  },
  {
    key: "fall",
    today: false,
    text: "Pain after a fall or injury",
    textHi: "गिरने या चोट लगने के बाद दर्द",
  },
  {
    key: "night",
    today: false,
    text: "Pain that wakes you every night",
    textHi: "ऐसा दर्द जो हर रात नींद से जगा दे",
  },
] as const;
export type JtRedFlag = (typeof JT_RED_FLAGS)[number]["key"];

/** What to do on a flare day, in English and Hindi. */
export const JT_FLARE_STEPS = [
  {
    key: "rest",
    text: "Rest the joint, but keep gently moving every hour so it does not stiffen",
    textHi: "जोड़ को आराम दें, पर हर घंटे थोड़ा हिलाते रहें ताकि जकड़न न हो",
  },
  {
    key: "heat",
    text: "Use a warm pack for stiffness, or a cold pack wrapped in a cloth for a swollen joint, for 15 minutes",
    textHi:
      "जकड़न में गरम सिकाई, या सूजे जोड़ पर कपड़े में लपेटकर ठंडी सिकाई, 15 मिनट तक करें",
  },
  {
    key: "moves",
    text: "Do the easy range-of-motion moves only, slowly and without forcing",
    textHi: "सिर्फ़ हल्के हिलाने वाले व्यायाम करें, धीरे और बिना ज़ोर लगाए",
  },
  {
    key: "relief",
    text: "Take simple pain relief only as your doctor has advised",
    textHi: "दर्द की दवा सिर्फ़ उतनी लें जितनी डॉक्टर ने बताई है",
  },
  {
    key: "call",
    text: "Call your doctor if it is not easing after 3 days, or if a warning sign appears",
    textHi: "3 दिन में आराम न मिले या कोई चेतावनी का लक्षण दिखे तो डॉक्टर को कॉल करें",
  },
] as const;

type Tip = { key: string; text: string; textHi: string };

/** Comfort tips for each joint, in English and Hindi. */
export const JT_TIPS: Record<JtArea, Tip[]> = {
  knee: [
    {
      key: "chair",
      text: "Sit on a firm chair of good height rather than on the floor or a low sofa",
      textHi: "ज़मीन या नीचे सोफ़े की जगह सही ऊँचाई की मज़बूत कुर्सी पर बैठें",
    },
    {
      key: "stairs",
      text: "On stairs, hold the rail and go up with the better leg first and down with the sore leg first",
      textHi:
        "सीढ़ियों पर रेलिंग पकड़ें, चढ़ते समय अच्छा पैर पहले और उतरते समय दर्द वाला पैर पहले रखें",
    },
    {
      key: "shoes",
      text: "Wear soft, cushioned footwear with a good grip, even at home",
      textHi: "घर में भी नरम, गद्देदार और फिसलन से बचाने वाली चप्पल पहनें",
    },
    {
      key: "weight",
      text: "Even a little weight loss takes load off the knees",
      textHi: "थोड़ा सा वज़न कम करने से भी घुटनों पर भार घटता है",
    },
  ],
  back: [
    {
      key: "lift",
      text: "Bend your knees, not your back, and keep things close to your body when lifting",
      textHi: "कुछ उठाते समय कमर नहीं, घुटने मोड़ें और सामान शरीर के पास रखें",
    },
    {
      key: "sit",
      text: "Sit with a small cushion behind your lower back and get up every 30 minutes",
      textHi: "कमर के पीछे छोटा तकिया रखकर बैठें और हर 30 मिनट में उठें",
    },
    {
      key: "sleep",
      text: "Sleep on your side with a pillow between your knees, or on your back with one under them",
      textHi:
        "करवट लेकर घुटनों के बीच तकिया रखकर, या पीठ के बल घुटनों के नीचे तकिया रखकर सोएँ",
    },
    {
      key: "walk",
      text: "Keep walking a little every day; long bed rest makes back pain slower to settle",
      textHi:
        "रोज़ थोड़ा चलते रहें, ज़्यादा दिन बिस्तर पर रहने से कमर दर्द देर से ठीक होता है",
    },
  ],
  neck: [
    {
      key: "phone",
      text: "Hold your phone at eye level instead of looking down",
      textHi: "नीचे देखने की जगह फ़ोन आँखों की ऊँचाई पर रखें",
    },
    {
      key: "screen",
      text: "Keep the top of your screen at eye level and take a short break every 30 minutes",
      textHi: "स्क्रीन का ऊपरी हिस्सा आँखों के बराबर रखें और हर 30 मिनट में छोटा ब्रेक लें",
    },
    {
      key: "pillow",
      text: "Use one pillow that keeps your neck in line with your back",
      textHi: "एक ऐसा तकिया लें जिससे गर्दन पीठ की सीध में रहे",
    },
    {
      key: "bag",
      text: "Carry bags in both hands or on both shoulders",
      textHi: "थैले दोनों हाथों में या दोनों कंधों पर उठाएँ",
    },
  ],
  shoulder: [
    {
      key: "reach",
      text: "Keep things you use often at waist to chest height so you do not reach overhead",
      textHi:
        "रोज़ की चीज़ें कमर से छाती की ऊँचाई पर रखें ताकि सिर के ऊपर हाथ न ले जाना पड़े",
    },
    {
      key: "sleep",
      text: "Sleep on the other side, hugging a pillow to support the sore arm",
      textHi: "दूसरी करवट सोएँ और दर्द वाले हाथ को सहारा देने के लिए तकिया गले लगाएँ",
    },
    {
      key: "warm",
      text: "A warm compress for 10 minutes before exercises eases the stiffness",
      textHi: "व्यायाम से पहले 10 मिनट गरम सिकाई से जकड़न कम होती है",
    },
  ],
  hip: [
    {
      key: "chair",
      text: "Use a chair with arms and sit with your knees a little lower than your hips",
      textHi: "हत्थे वाली कुर्सी पर बैठें, घुटने कूल्हों से थोड़े नीचे रहें",
    },
    {
      key: "sleep",
      text: "Sleep on the good side with a pillow between your knees",
      textHi: "अच्छी करवट सोएँ और घुटनों के बीच तकिया रखें",
    },
    {
      key: "toilet",
      text: "A raised toilet seat or Western toilet is easier on the hip than squatting",
      textHi: "उकड़ूँ बैठने की जगह ऊँची सीट या वेस्टर्न टॉयलेट कूल्हे के लिए आसान है",
    },
    {
      key: "shoes",
      text: "Wear flat, cushioned shoes and take short walks often",
      textHi: "सपाट, गद्देदार जूते पहनें और बार-बार थोड़ी सैर करें",
    },
  ],
  ankle: [
    {
      key: "shoes",
      text: "Wear firm shoes that hold the ankle, and avoid high heels",
      textHi: "टखने को सहारा देने वाले मज़बूत जूते पहनें, ऊँची एड़ी से बचें",
    },
    {
      key: "raise",
      text: "Rest with the foot raised on a pillow if it swells by evening",
      textHi: "शाम तक सूजन हो तो पैर तकिये पर ऊँचा रखकर आराम करें",
    },
    {
      key: "floor",
      text: "Keep floors dry and clear to avoid twisting the ankle again",
      textHi: "टखना फिर न मुड़े, इसके लिए फ़र्श सूखा और साफ़ रखें",
    },
  ],
};

const TEMPLATE_FOR: Partial<Record<JtArea, string>> = {
  knee: "knee_pain",
  back: "back_pain",
  neck: "neck_pain",
  shoulder: "frozen_shoulder",
  ankle: "ankle_sprain",
};

/** At most this many exercises per joint in the daily set. */
export const JT_PER_AREA = 4;

/** Pain at or above this counts as a hard day. */
export const JT_HARD = 7;

const bad = (msg: string) =>
  new AuthorizationError("VALIDATION_ERROR", msg, 400);

// ---------------------------------------------------------------------------
// Pure helpers

/** Pure: 0-3 mild, 4-6 moderate, 7-10 severe. */
export function jtPainBand(pain: number | null | undefined): JtBand | null {
  if (pain == null || !Number.isFinite(pain)) return null;
  if (pain <= 3) return "mild";
  if (pain <= 6) return "moderate";
  return "severe";
}

export type JtAlert = "today" | "soon";

/** Pure: "today" for new weakness or bladder or bowel trouble, "soon" for any other warning sign. */
export function jtAlert(warnings: readonly string[]): JtAlert | null {
  const ticked = JT_RED_FLAGS.filter((f) => warnings.includes(f.key));
  if (!ticked.length) return null;
  return ticked.some((f) => f.today) ? "today" : "soon";
}

export type JtDayRow = {
  day: string;
  pain: number | null;
  exercised: boolean;
  flare: boolean;
};

const mean = (xs: number[]) =>
  xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null;
const one = (x: number | null) => (x == null ? null : Math.round(x * 10) / 10);

/** Pure: the last 7 days (today and the 6 before) against the 7 before them. */
export function jointWeek(days: JtDayRow[], today: string) {
  const from = exAddDays(today, -6);
  const prevFrom = exAddDays(today, -13);
  const week = days.filter((d) => d.day >= from && d.day <= today);
  const prev = days.filter((d) => d.day >= prevFrom && d.day < from);
  const noted = week.filter((d) => d.pain != null) as (JtDayRow & {
    pain: number;
  })[];
  const avg = mean(noted.map((d) => d.pain));
  const prevAvg = mean(
    prev.filter((d) => d.pain != null).map((d) => d.pain as number),
  );
  // Best is the lowest pain, hardest the highest; on a tie the latest day wins.
  const byDay = noted.slice().sort((a, b) => (a.day < b.day ? 1 : -1));
  const best = byDay.reduce<(typeof byDay)[number] | null>(
    (m, d) => (!m || d.pain < m.pain ? d : m),
    null,
  );
  const worst = byDay.reduce<(typeof byDay)[number] | null>(
    (m, d) => (!m || d.pain > m.pain ? d : m),
    null,
  );
  const diff = avg != null && prevAvg != null ? avg - prevAvg : null;
  return {
    daysNoted: noted.length,
    avgPain: one(avg),
    avgBand: jtPainBand(avg == null ? null : Math.round(avg)),
    best: best
      ? { day: best.day, label: dayLabel(best.day), pain: best.pain }
      : null,
    worst: worst
      ? { day: worst.day, label: dayLabel(worst.day), pain: worst.pain }
      : null,
    exerciseDays: week.filter((d) => d.exercised).length,
    flareDays: week.filter((d) => d.flare).length,
    prevAvg: one(prevAvg),
    trend: (diff == null
      ? null
      : diff <= -1
        ? "better"
        : diff >= 1
          ? "worse"
          : "same") as "better" | "same" | "worse" | null,
  };
}

/** Pure: pain at or above 7 on 3 of the last 4 days with a pain note. */
export function jtBadRun(days: JtDayRow[]): boolean {
  const last4 = days
    .filter((d) => d.pain != null)
    .sort((a, b) => (a.day < b.day ? 1 : -1))
    .slice(0, 4);
  return last4.filter((d) => (d.pain as number) >= JT_HARD).length >= 3;
}

/** Pure: the daily home exercises for the chosen joints. */
export function jtExerciseSet(areas: readonly string[]) {
  return JT_AREA_LIST.filter((a) => areas.includes(a.key)).map((a) => {
    const tpl = TEMPLATE_FOR[a.key]
      ? exerciseTemplate(TEMPLATE_FOR[a.key]!)
      : undefined;
    const items = tpl
      ? tpl.items.map((it) => {
          const ex = exerciseByKey(it.key)!;
          return {
            ...ex,
            reps: it.reps ?? ex.reps,
            sets: it.sets ?? ex.sets,
            holdSec: it.holdSec ?? ex.holdSec,
            perDay: it.perDay ?? ex.perDay,
          };
        })
      : EXERCISES.filter((e) => e.area === (a.key as ExerciseArea));
    return {
      area: a.key,
      label: a.label,
      labelHi: a.labelHi,
      items: items.slice(0, JT_PER_AREA).map((e) => ({
        key: e.key,
        pose: e.pose,
        title: e.title,
        titleHi: e.titleHi,
        steps: e.steps,
        stepsHi: e.stepsHi,
        dose: doseLabel(e, "en"),
        doseHi: doseLabel(e, "hi"),
        caution: e.caution ?? null,
        cautionHi: e.cautionHi ?? null,
      })),
    };
  });
}

function hhmm(raw: unknown): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(raw ?? "").trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

// ---------------------------------------------------------------------------
// View

async function jointView(db: PrismaClient, userId: string, now: Date) {
  const today = exIstDay(now);
  const yesterday = exAddDays(today, -1);
  const [person, plan, helpers, rows, doctorPlans] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    db.jointPlan.findUnique({ where: { userId } }),
    careHelpersOf(db, userId),
    db.jointDay.findMany({
      where: { userId, day: { gte: exAddDays(today, -59) } },
      orderBy: { day: "desc" },
    }),
    db.exercisePlan.count({
      where: {
        patientUserId: userId,
        familyMemberId: null,
        sentAt: { not: null },
        status: "active",
      },
    }),
  ]);
  const active = plan?.status === "active";
  const areas = (plan?.areas ?? []) as JtArea[];
  const startedBy = plan?.startedByDoctorId
    ? await db.doctorProfile.findUnique({
        where: { id: plan.startedByDoctorId },
        select: { displayName: true, user: { select: { name: true } } },
      })
    : null;
  const startDay = plan ? exIstDay(plan.createdAt) : today;
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const entry = (day: string) => {
    const r = byDay.get(day);
    return r
      ? {
          day,
          pain: r.pain,
          band: jtPainBand(r.pain),
          stiffness: r.stiffness as JtStiffness | null,
          walk: r.walk as JtWalk | null,
          exercised: r.exercised,
          flare: r.flare,
          warnings: r.warnings as JtRedFlag[],
        }
      : null;
  };
  const todayEntry = entry(today);
  const firstDay = rows.length ? rows[rows.length - 1]!.day : today;
  const shownFrom = firstDay < startDay ? firstDay : startDay;
  return {
    firstName: personFirstName(person?.name),
    today,
    todayLabel: dayLabel(today),
    yesterday,
    yesterdayLabel: dayLabel(yesterday),
    helpers: helpers.map((h) => ({ name: h.name, relation: h.relation })),
    areaList: JT_AREA_LIST,
    worseList: JT_WORSE,
    stiffnessList: [...JT_STIFFNESS],
    walkList: [...JT_WALK],
    redFlags: JT_RED_FLAGS,
    flareSteps: JT_FLARE_STEPS,
    plan: plan
      ? {
          active,
          areas,
          worseWith: plan.worseWith as JtWorse[],
          exerciseTime: plan.exerciseTime,
          familyAlerts: plan.familyAlerts,
          // Plan R3: pain numbers in the monthly family summary.
          shareFamily: plan.shareFamily,
          startLabel: dayLabel(startDay),
          // Plan R2: the doctor who started it and the review they set.
          startedBy: startedBy
            ? startedBy.displayName?.trim() || startedBy.user.name || null
            : null,
          reviewLabel:
            active && plan.reviewDay && plan.reviewDay >= today
              ? dayLabel(plan.reviewDay)
              : null,
        }
      : null,
    todayEntry,
    yesterdayEntry: entry(yesterday),
    alert: active && todayEntry ? jtAlert(todayEntry.warnings) : null,
    showFlare:
      active &&
      !!todayEntry &&
      (todayEntry.flare || (todayEntry.pain ?? 0) >= JT_HARD),
    last14: Array.from({ length: 14 }, (_, i) => {
      const day = exAddDays(today, i - 13);
      const r = byDay.get(day);
      return {
        day,
        label: dayLabel(day),
        band: jtPainBand(r?.pain),
        exercised: r?.exercised ?? false,
        state: (r && r.pain != null
          ? "noted"
          : day < shownFrom
            ? "before"
            : day === today
              ? "open"
              : "blank") as "noted" | "before" | "open" | "blank",
      };
    }),
    week: jointWeek(rows, today),
    chart: {
      from: exAddDays(today, -29),
      to: today,
      fromLabel: dayLabel(exAddDays(today, -29)),
      toLabel: dayLabel(today),
      points: rows
        .filter((r) => r.pain != null && r.day >= exAddDays(today, -29))
        .reverse()
        .map((r) => ({
          day: r.day,
          label: dayLabel(r.day),
          pain: r.pain as number,
          index:
            29 -
            Math.round(
              (Date.parse(`${today}T00:00:00Z`) -
                Date.parse(`${r.day}T00:00:00Z`)) /
                86_400_000,
            ),
        })),
    },
    exercises: jtExerciseSet(areas),
    doctorPlan: doctorPlans > 0,
    tips: JT_AREA_LIST.filter((a) => areas.includes(a.key)).map((a) => ({
      area: a.key,
      label: a.label,
      labelHi: a.labelHi,
      tips: JT_TIPS[a.key],
    })),
  };
}

export type JointsView = Awaited<ReturnType<typeof jointView>>;

export async function myJoints(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  return jointView(db, userId, now);
}

// ---------------------------------------------------------------------------
// Actions

export type JointsAction = {
  action?: unknown;
  areas?: unknown;
  worseWith?: unknown;
  pain?: unknown;
  stiffness?: unknown;
  walk?: unknown;
  flare?: unknown;
  warnings?: unknown;
  day?: unknown;
  done?: unknown;
  exerciseTime?: unknown;
  familyAlerts?: unknown;
  shareFamily?: unknown;
};

async function claim(db: PrismaClient, userId: string, key: string, now: Date) {
  const r = await db.patientMoment.createMany({
    data: [{ userId, key, notifiedAt: now }],
    skipDuplicates: true,
  });
  return r.count > 0;
}

async function activePlan(db: PrismaClient, userId: string) {
  const plan = await db.jointPlan.findUnique({ where: { userId } });
  if (!plan || plan.status !== "active") throw bad("Start Easy joints first.");
  return plan;
}

function pickDay(raw: unknown, today: string) {
  if (raw == null || raw === "") return today;
  const day = String(raw);
  if (day !== today && day !== exAddDays(today, -1))
    throw bad("You can note today or yesterday.");
  return day;
}

function pickList<T extends string>(
  raw: unknown,
  allowed: readonly T[],
  what: string,
): T[] {
  if (raw == null) return [];
  if (!Array.isArray(raw)) throw bad(`Check the ${what}.`);
  for (const x of raw)
    if (!(allowed as readonly unknown[]).includes(x))
      throw bad(`Check the ${what}.`);
  return allowed.filter((a) => raw.includes(a));
}

async function lastDays(db: PrismaClient, userId: string, today: string) {
  return db.jointDay.findMany({
    where: { userId, day: { gte: exAddDays(today, -30) } },
    select: {
      day: true,
      pain: true,
      exercised: true,
      flare: true,
      warnings: true,
    },
  });
}

/** Tell linked family once a day per kind, so a warning still goes out after a hard run, without numbers, if the person turned it on. */
async function familyNote(
  db: PrismaClient,
  userId: string,
  kind: "run" | "warning",
  today: string,
  now: Date,
) {
  if (!(await claim(db, userId, `jtal:${kind}:${userId}:${today}`, now))) return;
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
        title:
          kind === "run"
            ? `${who} is having a hard time with joint pain`
            : `${who} may need to see a doctor about their joint pain`,
        body:
          kind === "run"
            ? `${who} has had a few hard days with joint pain. A call might help.`
            : `${who} noted a sign that their pain should be looked at by a doctor. A call to see how they are may help.`,
        href: `/patient/caring/${h.linkId}`,
      },
      { now, push: true },
    ).catch(() => null);
}

/**
 * `{ action: "setup", areas, worseWith? }`, `{ action: "day", pain, stiffness?, walk?, flare?, warnings?, day? }`,
 * `{ action: "exercised", done, day? }`, `{ action: "settings", exerciseTime?, familyAlerts?, shareFamily? }`,
 * `{ action: "stop" }` or `{ action: "restart" }`.
 */
export async function updateMyJoints(
  db: PrismaClient,
  userId: string,
  input: JointsAction,
  now = new Date(),
) {
  const today = exIstDay(now);
  switch (input?.action) {
    case "setup": {
      const areas = pickList(input.areas, JT_AREAS, "joints");
      if (!areas.length) throw bad("Pick at least one joint.");
      const worseWith = pickList(
        input.worseWith,
        JT_WORSE.map((w) => w.key),
        "list of what makes it worse",
      );
      const data = { areas, worseWith, status: "active" };
      await db.jointPlan.upsert({
        where: { userId },
        create: { userId, ...data },
        update: data,
      });
      break;
    }
    case "day": {
      const plan = await activePlan(db, userId);
      const day = pickDay(input.day, today);
      const pain = Number(input.pain);
      if (
        input.pain == null ||
        !Number.isInteger(pain) ||
        pain < 0 ||
        pain > 10
      )
        throw bad("Pick a pain number from 0 to 10.");
      const stiffness =
        input.stiffness == null || input.stiffness === ""
          ? null
          : String(input.stiffness);
      if (stiffness && !(JT_STIFFNESS as readonly string[]).includes(stiffness))
        throw bad("Check the morning stiffness.");
      const walk =
        input.walk == null || input.walk === "" ? null : String(input.walk);
      if (walk && !(JT_WALK as readonly string[]).includes(walk))
        throw bad("Check how walking was.");
      if (input.flare != null && typeof input.flare !== "boolean")
        throw bad("Check the flare switch.");
      const warnings = pickList(
        input.warnings,
        JT_RED_FLAGS.map((f) => f.key),
        "warning signs",
      );
      const before = await lastDays(db, userId, today);
      const was = before.find((d) => d.day === day);
      const data = {
        pain,
        stiffness,
        walk,
        warnings,
        ...(typeof input.flare === "boolean" ? { flare: input.flare } : {}),
      };
      await db.jointDay.upsert({
        where: { userId_day: { userId, day } },
        create: { userId, day, ...data },
        update: data,
      });
      if (!plan.familyAlerts) break;
      const after = [
        ...before.filter((d) => d.day !== day),
        {
          day,
          pain,
          exercised: was?.exercised ?? false,
          flare: data.flare ?? was?.flare ?? false,
          warnings,
        },
      ];
      // A newly ticked warning sign, or a run of hard days that starts now.
      const newWarning = warnings.some((w) => !was?.warnings.includes(w));
      if (newWarning) await familyNote(db, userId, "warning", today, now);
      else if (jtBadRun(after) && !jtBadRun(before))
        await familyNote(db, userId, "run", today, now);
      break;
    }
    case "exercised": {
      await activePlan(db, userId);
      const day = pickDay(input.day, today);
      if (typeof input.done !== "boolean")
        throw bad("Tell us if you did them.");
      await db.jointDay.upsert({
        where: { userId_day: { userId, day } },
        create: { userId, day, exercised: input.done, warnings: [] },
        update: { exercised: input.done },
      });
      break;
    }
    case "settings": {
      await activePlan(db, userId);
      const data: {
        exerciseTime?: string | null;
        familyAlerts?: boolean;
        shareFamily?: boolean;
      } = {};
      if ("exerciseTime" in input) {
        if (input.exerciseTime == null || input.exerciseTime === "")
          data.exerciseTime = null;
        else if (hhmm(input.exerciseTime) == null)
          throw bad("Use a time like 08:00.");
        else data.exerciseTime = String(input.exerciseTime).trim();
      }
      if (typeof input.familyAlerts === "boolean")
        data.familyAlerts = input.familyAlerts;
      if (typeof input.shareFamily === "boolean")
        data.shareFamily = input.shareFamily;
      if (!Object.keys(data).length) throw bad("Nothing to change.");
      await db.jointPlan.update({ where: { userId }, data });
      break;
    }
    case "stop":
      await activePlan(db, userId);
      await db.jointPlan.update({
        where: { userId },
        data: { status: "stopped" },
      });
      break;
    case "restart": {
      const plan = await db.jointPlan.findUnique({ where: { userId } });
      if (!plan) throw bad("Start Easy joints first.");
      await db.jointPlan.update({
        where: { userId },
        data: { status: "active" },
      });
      break;
    }
    default:
      throw bad("Unknown action.");
  }
  return jointView(db, userId, now);
}

// ---------------------------------------------------------------------------
// Sweep

/**
 * Sweep step, at most one note per person per run:
 * - the exercise reminder in the hour after the time the person picked, if
 *   the exercises are not ticked today;
 * - 7 pm to 9 pm, a gentle nudge to note today's pain if nothing is noted;
 * - Plan R2: 9 am to 9 pm the day before a doctor's review, a reminder to book
 *   or attend, once.
 */
export async function sendJointNotes(db: PrismaClient, now = new Date()) {
  let sent = 0;
  let cursor: string | undefined;
  // Pages in id order so everyone is reached, however many there are.
  for (;;) {
    const plans = await db.jointPlan.findMany({
      where: { status: "active" },
      orderBy: { id: "asc" },
      take: 5000,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    if (!plans.length) break;
    sent += await jointNotesFor(db, plans, now);
    if (plans.length < 5000) break;
    cursor = plans[plans.length - 1]!.id;
  }
  return { jointNotes: sent };
}

async function jointNotesFor(
  db: PrismaClient,
  plans: Awaited<ReturnType<PrismaClient["jointPlan"]["findMany"]>>,
  now: Date,
) {
  const minute = istMinuteOf(now);
  const today = exIstDay(now);
  const days = await db.jointDay.findMany({
    where: { userId: { in: plans.map((p) => p.userId) }, day: today },
    select: { userId: true, pain: true, exercised: true },
  });
  const todays = new Map(days.map((d) => [d.userId, d]));
  const evening = minute >= 19 * 60 && minute < 21 * 60;
  let sent = 0;
  const tomorrow = exAddDays(today, 1);
  for (const p of plans) {
    const d = todays.get(p.userId);
    if (
      p.reviewDay === tomorrow &&
      minute >= 9 * 60 &&
      minute < 21 * 60 &&
      (await claim(db, p.userId, `jtrv:${p.userId}:${p.reviewDay}`, now))
    ) {
      await notifyUser(
        db,
        {
          userId: p.userId,
          kind: "reminder",
          title: `Your joint review is tomorrow, ${dayLabel(p.reviewDay)}`,
          body: "Your doctor would like to see how your joints are doing. Please book a visit if you have not yet, and bring your pain notes.",
          href: "/patient/joints",
        },
        { now, push: true },
      ).catch(() => null);
      sent++;
      continue;
    }
    const rem = hhmm(p.exerciseTime);
    if (
      rem != null &&
      minute >= rem &&
      minute < rem + 60 &&
      !d?.exercised &&
      (await claim(db, p.userId, `jtr:${p.userId}:${today}`, now))
    ) {
      await notifyUser(
        db,
        {
          userId: p.userId,
          kind: "reminder",
          title: "Time for your joint exercises",
          body: "A few gentle moves keep your joints easy. It takes about 10 minutes.",
          href: "/patient/joints",
        },
        { now, push: true },
      ).catch(() => null);
      sent++;
      continue;
    }
    if (
      evening &&
      d?.pain == null &&
      (await claim(db, p.userId, `jtn:${p.userId}:${today}`, now))
    ) {
      await notifyUser(
        db,
        {
          userId: p.userId,
          kind: "reminder",
          title: "How were your joints today",
          body: "A quick tap on the pain scale helps you and your doctor see how the week is going.",
          href: "/patient/joints",
        },
        { now, push: false },
      ).catch(() => null);
      sent++;
    }
  }
  return sent;
}
