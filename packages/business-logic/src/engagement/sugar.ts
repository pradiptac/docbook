import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { careHelpersOf, istMinuteOf, personFirstName } from "./daily-checkin";
import { dayLabel, exAddDays, exIstDay } from "./exercises";
import { addVital } from "./health-record";
import { notifyUser } from "./inbox";

/**
 * Plan Q1: Steady sugar, a diabetes and blood pressure companion. The person
 * picks diabetes, BP or both, logs sugar (fasting, after a meal or random)
 * and BP readings, and sees each one against their own targets: in range, a
 * bit high, low or "please check". A low sugar shows the 15-15 rule; a very
 * high reading asks them to call their doctor today. The week shows time in
 * range and averages, with a 30-day chart, the HbA1c due date, a weekly foot
 * check and a yearly eye test. Readings are saved in the health record
 * (vital_reading) and HbA1c in lab values, so doctors and reports see them
 * as before. Linked family hear of a very low or very high reading only if
 * the person turns that on, and never the numbers.
 */

export const SUGAR_CONDITIONS = ["diabetes", "bp"] as const;
export type SugarCondition = (typeof SUGAR_CONDITIONS)[number];

export const SG_CONTEXTS = ["fasting", "after_meal", "random"] as const;
export type SgContext = (typeof SG_CONTEXTS)[number];

export type SgLevel = "low" | "in" | "high" | "check";

export const SUGAR_DEFAULT_TARGETS = {
  fastingLow: 80,
  fastingHigh: 130,
  afterMealHigh: 180,
  sysHigh: 140,
  diaHigh: 90,
};
export type SugarTargets = typeof SUGAR_DEFAULT_TARGETS;

/** Allowed ranges when the person or a doctor changes the targets. */
export const SUGAR_TARGET_LIMITS: Record<keyof SugarTargets, [number, number]> =
  {
    fastingLow: [70, 120],
    fastingHigh: [100, 200],
    afterMealHigh: [120, 250],
    sysHigh: [110, 160],
    diaHigh: [70, 100],
  };

/** Sugar below this is low (mg/dL); at or above SUGAR_VERY_HIGH it needs a call today. */
export const SUGAR_LOW = 70;
export const SUGAR_VERY_HIGH = 300;
/** BP at or above 180 / 120 needs a call today; below 90 / 60 is low. */
export const BP_VERY_HIGH = { sys: 180, dia: 120 };
export const BP_LOW = { sys: 90, dia: 60 };

export const HBA1C_EVERY_DAYS = 90;
export const HBA1C_TARGET = 7;
export const FOOT_EVERY_DAYS = 7;
export const EYE_EVERY_DAYS = 365;

/** The 15-15 rule for a low sugar, in English and Hindi. */
export const SUGAR_LOW_STEPS = [
  {
    key: "eat",
    text: "Eat or drink 15 g of fast sugar now: 3 teaspoons of sugar or glucose in water, half a glass of juice, or 3 to 4 glucose tablets",
    textHi:
      "अभी 15 ग्राम जल्दी असर करने वाली शक्कर लें: पानी में 3 चम्मच चीनी या ग्लूकोज़, आधा गिलास जूस, या 3 से 4 ग्लूकोज़ की गोलियाँ",
  },
  {
    key: "wait",
    text: "Sit and rest for 15 minutes, then check your sugar again",
    textHi: "15 मिनट बैठकर आराम करें, फिर शुगर दोबारा जाँचें",
  },
  {
    key: "repeat",
    text: "If it is still below 70, take another 15 g and check again after 15 minutes",
    textHi: "अगर अब भी 70 से कम है, तो 15 ग्राम और लें और 15 मिनट बाद फिर जाँचें",
  },
  {
    key: "snack",
    text: "Once it is above 70, eat a small snack or your next meal, like a roti or biscuits with milk",
    textHi:
      "70 से ऊपर आने पर थोड़ा नाश्ता या अगला खाना लें, जैसे रोटी या दूध के साथ बिस्किट",
  },
  {
    key: "help",
    text: "If you feel confused, very drowsy or cannot swallow, someone should call 108",
    textHi: "अगर भ्रम हो, बहुत नींद आए या निगल न पाएँ, तो कोई 108 पर कॉल करे",
  },
] as const;

/** Simple food swaps, in English and Hindi. */
export const SUGAR_SWAPS = [
  {
    key: "rice",
    text: "Half your usual rice, with more dal and vegetables on the plate",
    textHi: "सामान्य से आधा चावल, और थाली में ज़्यादा दाल और सब्ज़ी",
  },
  {
    key: "roti",
    text: "Mixed-grain or bajra roti in place of maida roti or naan",
    textHi: "मैदे की रोटी या नान की जगह मिक्स आटे या बाजरे की रोटी",
  },
  {
    key: "tea",
    text: "Tea with less sugar each week until you need none",
    textHi: "हर हफ़्ते चाय में थोड़ी कम चीनी, जब तक बिना चीनी अच्छी न लगे",
  },
  {
    key: "fruit",
    text: "A whole fruit like guava, apple or orange in place of juice",
    textHi: "जूस की जगह पूरा फल, जैसे अमरूद, सेब या संतरा",
  },
  {
    key: "snack",
    text: "Roasted chana or a handful of nuts in place of namkeen or biscuits",
    textHi: "नमकीन या बिस्किट की जगह भुने चने या मुट्ठी भर मेवे",
  },
  {
    key: "salt",
    text: "Less salt and pickle, and no extra salt at the table, for your BP",
    textHi: "BP के लिए कम नमक और अचार, और खाने पर ऊपर से नमक नहीं",
  },
  {
    key: "walk",
    text: "A 10-minute walk after your biggest meal",
    textHi: "सबसे बड़े खाने के बाद 10 मिनट की सैर",
  },
] as const;

/** What to look at in a weekly foot check, in English and Hindi. */
export const SUGAR_FOOT_STEPS = [
  {
    key: "look",
    text: "Look at the top, sole and between the toes, with a mirror if needed",
    textHi: "पैर के ऊपर, तलवे और उँगलियों के बीच देखें, ज़रूरत हो तो शीशे से",
  },
  {
    key: "cuts",
    text: "Check for cuts, blisters, cracks, redness or swelling",
    textHi: "कटने, छाले, दरार, लाली या सूजन देखें",
  },
  {
    key: "feel",
    text: "Notice any numbness, burning or a sore that is slow to heal",
    textHi: "सुन्नपन, जलन या धीरे भरने वाला घाव देखें",
  },
  {
    key: "care",
    text: "Wash and dry well between the toes, and wear soft footwear, even at home",
    textHi: "उँगलियों के बीच अच्छे से धोकर सुखाएँ, और घर में भी नरम चप्पल पहनें",
  },
] as const;

const bad = (msg: string) =>
  new AuthorizationError("VALIDATION_ERROR", msg, 400);

// ---------------------------------------------------------------------------
// Pure helpers

/** Pure: how a sugar reading sits against the targets. */
export function sgSugarLevel(
  value: number,
  context: string | null,
  t: SugarTargets,
): SgLevel {
  if (value < SUGAR_LOW) return "low";
  if (value >= SUGAR_VERY_HIGH) return "check";
  if (context === "fasting") return value > t.fastingHigh ? "high" : "in";
  return value > t.afterMealHigh ? "high" : "in";
}

/** Pure: how a BP reading sits against the targets (high when at or above the target). */
export function sgBpLevel(sys: number, dia: number, t: SugarTargets): SgLevel {
  if (sys >= BP_VERY_HIGH.sys || dia >= BP_VERY_HIGH.dia) return "check";
  if (sys < BP_LOW.sys || dia < BP_LOW.dia) return "low";
  if (sys >= t.sysHigh || dia >= t.diaHigh) return "high";
  return "in";
}

const LEVEL_RANK: Record<SgLevel, number> = {
  in: 0,
  high: 1,
  low: 2,
  check: 3,
};
/** Pure: the most important of several levels. */
export function worstLevel(levels: SgLevel[]): SgLevel | null {
  return levels.length
    ? levels.reduce((a, b) => (LEVEL_RANK[b] > LEVEL_RANK[a] ? b : a))
    : null;
}

export type SugarReading = {
  id: string;
  type: "sugar" | "bp";
  value: number;
  value2: number | null;
  context: string | null;
  takenAt: Date;
};

type Rated = SugarReading & { day: string; level: SgLevel };

export function rateReadings(rows: SugarReading[], t: SugarTargets): Rated[] {
  return rows.map((r) => ({
    ...r,
    day: exIstDay(r.takenAt),
    level:
      r.type === "bp"
        ? sgBpLevel(r.value, r.value2 ?? 0, t)
        : sgSugarLevel(r.value, r.context, t),
  }));
}

const avg = (xs: number[]) =>
  xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null;
const pctOf = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);

/** Pure: the last 7 days (today and the 6 before). */
export function sugarWeek(rated: Rated[], today: string) {
  const from = exAddDays(today, -6);
  const week = rated.filter((r) => r.day >= from && r.day <= today);
  const sugar = week.filter((r) => r.type === "sugar");
  const bp = week.filter((r) => r.type === "bp");
  const sugarIn = sugar.filter((r) => r.level === "in").length;
  const bpIn = bp.filter((r) => r.level === "in").length;
  return {
    daysLogged: new Set(week.map((r) => r.day)).size,
    sugar: {
      count: sugar.length,
      inRange: sugarIn,
      pct: pctOf(sugarIn, sugar.length),
      lows: sugar.filter((r) => r.level === "low").length,
      veryHigh: sugar.filter((r) => r.level === "check").length,
      avgFasting: avg(
        sugar.filter((r) => r.context === "fasting").map((r) => r.value),
      ),
      avgAfterMeal: avg(
        sugar.filter((r) => r.context !== "fasting").map((r) => r.value),
      ),
    },
    bp: {
      count: bp.length,
      inRange: bpIn,
      pct: pctOf(bpIn, bp.length),
      avgSys: avg(bp.map((r) => r.value)),
      avgDia: avg(bp.map((r) => r.value2 ?? 0)),
      veryHigh: bp.filter((r) => r.level === "check").length,
    },
  };
}

export type SugarAlert = "lowSugar" | "highSugar" | "highBp" | "lowBp";

/** Pure: the attention card for the latest reading of today, if it needs one. */
export function sugarAlert(rated: Rated[], today: string): SugarAlert | null {
  const latest = rated
    .filter((r) => r.day === today)
    .sort((a, b) => b.takenAt.getTime() - a.takenAt.getTime());
  const lastSugar = latest.find((r) => r.type === "sugar");
  const lastBp = latest.find((r) => r.type === "bp");
  if (lastSugar?.level === "low") return "lowSugar";
  if (lastSugar?.level === "check") return "highSugar";
  if (lastBp?.level === "check") return "highBp";
  if (lastBp?.level === "low") return "lowBp";
  return null;
}

/** Pure: read and check a target change against the limits. */
export function readTargets(
  raw: Record<string, unknown>,
  base: SugarTargets,
): SugarTargets {
  const out = { ...base };
  for (const k of Object.keys(SUGAR_TARGET_LIMITS) as (keyof SugarTargets)[]) {
    if (raw[k] == null || raw[k] === "") continue;
    const n = Number(raw[k]);
    const [lo, hi] = SUGAR_TARGET_LIMITS[k];
    if (!Number.isInteger(n) || n < lo || n > hi)
      throw bad(`Keep this target between ${lo} and ${hi}.`);
    out[k] = n;
  }
  if (out.fastingLow >= out.fastingHigh)
    throw bad("The fasting range needs a lower number first.");
  return out;
}

function hhmm(raw: unknown): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(raw ?? "").trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

// ---------------------------------------------------------------------------
// View

function targetsOf(
  plan: {
    fastingLow: number;
    fastingHigh: number;
    afterMealHigh: number;
    sysHigh: number;
    diaHigh: number;
  } | null,
): SugarTargets {
  return plan
    ? {
        fastingLow: plan.fastingLow,
        fastingHigh: plan.fastingHigh,
        afterMealHigh: plan.afterMealHigh,
        sysHigh: plan.sysHigh,
        diaHigh: plan.diaHigh,
      }
    : { ...SUGAR_DEFAULT_TARGETS };
}

/** Readings the person logged for themselves (not for a family member) since `from`. */
export async function sugarReadingsOf(
  db: PrismaClient,
  userId: string,
  from: Date,
  to?: Date,
): Promise<SugarReading[]> {
  const rows = await db.vitalReading.findMany({
    where: {
      ownerUserId: userId,
      familyMemberId: null,
      type: { in: ["sugar", "bp"] },
      takenAt: { gte: from, ...(to ? { lte: to } : {}) },
    },
    orderBy: { takenAt: "desc" },
    select: {
      id: true,
      type: true,
      value: true,
      value2: true,
      context: true,
      takenAt: true,
    },
  });
  return rows as SugarReading[];
}

const istTime = (d: Date) =>
  new Date(d.getTime() + 5.5 * 3_600_000).toISOString().slice(11, 16);

async function sugarView(db: PrismaClient, userId: string, now: Date) {
  const today = exIstDay(now);
  const from = new Date(`${exAddDays(today, -59)}T00:00:00+05:30`);
  const [person, plan, helpers, readings, hba1c, checks] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    db.sugarPlan.findUnique({ where: { userId } }),
    careHelpersOf(db, userId),
    sugarReadingsOf(db, userId, from),
    db.labValue.findMany({
      where: { ownerUserId: userId, familyMemberId: null, test: "hba1c" },
      orderBy: { takenOn: "desc" },
      take: 4,
      select: { value: true, takenOn: true },
    }),
    db.sugarCheck.findMany({
      where: { userId },
      orderBy: { day: "desc" },
      take: 20,
    }),
  ]);
  const targets = targetsOf(plan);
  const rated = rateReadings(readings, targets);
  const conditions = (plan?.conditions ?? []) as SugarCondition[];
  const diabetes = conditions.includes("diabetes");
  const active = plan?.status === "active";
  const targetsBy = plan?.targetsByDoctorId
    ? await db.doctorProfile.findUnique({
        where: { id: plan.targetsByDoctorId },
        select: { displayName: true, user: { select: { name: true } } },
      })
    : null;
  const startDay = plan ? exIstDay(plan.createdAt) : today;
  const byDay = new Map<string, Rated[]>();
  for (const r of rated) byDay.set(r.day, [...(byDay.get(r.day) ?? []), r]);
  const firstDay = rated.length ? rated[rated.length - 1]!.day : today;
  const shownFrom = firstDay < startDay ? firstDay : startDay;
  const lastA1c = hba1c[0] ?? null;
  const a1cDay = lastA1c ? lastA1c.takenOn.toISOString().slice(0, 10) : null;
  const a1cDue = a1cDay ? exAddDays(a1cDay, HBA1C_EVERY_DAYS) : null;
  const lastFoot = checks.find((c) => c.kind === "foot") ?? null;
  const lastEye = checks.find((c) => c.kind === "eye") ?? null;
  const row = (r: Rated) => ({
    id: r.id,
    type: r.type,
    value: r.value,
    value2: r.value2,
    context: r.context as SgContext | null,
    day: r.day,
    dayLabel: dayLabel(r.day),
    time: istTime(r.takenAt),
    level: r.level,
  });
  return {
    firstName: personFirstName(person?.name),
    today,
    todayLabel: dayLabel(today),
    helpers: helpers.map((h) => ({ name: h.name, relation: h.relation })),
    conditionsList: [...SUGAR_CONDITIONS],
    contexts: [...SG_CONTEXTS],
    defaults: SUGAR_DEFAULT_TARGETS,
    targetLimits: SUGAR_TARGET_LIMITS,
    lowSteps: SUGAR_LOW_STEPS,
    swaps: SUGAR_SWAPS,
    footSteps: SUGAR_FOOT_STEPS,
    a1cTarget: HBA1C_TARGET,
    plan: plan
      ? {
          active,
          conditions,
          lowRisk: plan.lowRisk,
          targets,
          targetsBy: targetsBy
            ? targetsBy.displayName?.trim() || targetsBy.user.name || "Doctor"
            : null,
          reminderTime: plan.reminderTime,
          familyAlerts: plan.familyAlerts,
          shareFamily: plan.shareFamily,
          startLabel: dayLabel(startDay),
        }
      : null,
    todayReadings: (byDay.get(today) ?? [])
      .slice()
      .sort((a, b) => a.takenAt.getTime() - b.takenAt.getTime())
      .map(row),
    recent: rated.slice(0, 8).map(row),
    alert: active ? sugarAlert(rated, today) : null,
    week: sugarWeek(rated, today),
    last30: Array.from({ length: 30 }, (_, i) => {
      const day = exAddDays(today, i - 29);
      const rs = byDay.get(day) ?? [];
      return {
        day,
        label: dayLabel(day),
        sugar: worstLevel(
          rs.filter((r) => r.type === "sugar").map((r) => r.level),
        ),
        bp: worstLevel(rs.filter((r) => r.type === "bp").map((r) => r.level)),
        state: (rs.length
          ? "logged"
          : day < shownFrom
            ? "before"
            : day === today
              ? "open"
              : "blank") as "logged" | "before" | "open" | "blank",
      };
    }),
    chart: {
      from: exAddDays(today, -29),
      to: today,
      sugar: rated
        .filter((r) => r.type === "sugar" && r.day >= exAddDays(today, -29))
        .reverse()
        .map(row),
      bp: rated
        .filter((r) => r.type === "bp" && r.day >= exAddDays(today, -29))
        .reverse()
        .map(row),
    },
    hba1c: {
      last: lastA1c
        ? { value: lastA1c.value, dayLabel: dayLabel(a1cDay!) }
        : null,
      history: hba1c.map((h) => ({
        value: h.value,
        dayLabel: dayLabel(h.takenOn.toISOString().slice(0, 10)),
      })),
      dueLabel: a1cDue ? dayLabel(a1cDue) : null,
      due: active && diabetes && (!a1cDue || a1cDue <= today),
    },
    foot: {
      lastLabel: lastFoot ? dayLabel(lastFoot.day) : null,
      lastResult: (lastFoot?.result ?? null) as "ok" | "concern" | null,
      doneToday: lastFoot?.day === today,
      due:
        active &&
        diabetes &&
        (!lastFoot || lastFoot.day <= exAddDays(today, -FOOT_EVERY_DAYS)),
    },
    eye: {
      lastLabel: lastEye ? dayLabel(lastEye.day) : null,
      due:
        active &&
        diabetes &&
        (!lastEye || lastEye.day <= exAddDays(today, -EYE_EVERY_DAYS)),
    },
  };
}

export type SugarView = Awaited<ReturnType<typeof sugarView>>;

export async function mySugar(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  return sugarView(db, userId, now);
}

// ---------------------------------------------------------------------------
// Actions

export type SugarAction = {
  action?: unknown;
  conditions?: unknown;
  lowRisk?: unknown;
  type?: unknown;
  value?: unknown;
  value2?: unknown;
  context?: unknown;
  takenAt?: unknown;
  takenOn?: unknown;
  result?: unknown;
  day?: unknown;
  targets?: unknown;
  reminderTime?: unknown;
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
  const plan = await db.sugarPlan.findUnique({ where: { userId } });
  if (!plan || plan.status !== "active") throw bad("Start Steady sugar first.");
  return plan;
}

async function logReading(
  db: PrismaClient,
  userId: string,
  input: SugarAction,
  today: string,
  now: Date,
) {
  const plan = await activePlan(db, userId);
  const type = String(input.type ?? "");
  if (type !== "sugar" && type !== "bp") throw bad("Pick sugar or BP.");
  const context = type === "sugar" ? String(input.context ?? "") : null;
  if (
    type === "sugar" &&
    !(SG_CONTEXTS as readonly string[]).includes(context!)
  )
    throw bad("Pick fasting, after a meal or random.");
  let takenAt: string | null = null;
  if (input.takenAt != null && input.takenAt !== "") {
    const d = new Date(String(input.takenAt));
    if (Number.isNaN(d.getTime())) throw bad("Check the time.");
    if (d.getTime() > now.getTime() + 5 * 60_000)
      throw bad("The time can't be in the future.");
    if (exIstDay(d) < exAddDays(today, -1))
      throw bad("You can log today or yesterday.");
    takenAt = d.toISOString();
  }
  const saved = await addVital(db, userId, {
    type,
    value: Number(input.value),
    value2: type === "bp" ? Number(input.value2) : null,
    context,
    takenAt,
  });
  const t = targetsOf(plan);
  const level =
    type === "bp"
      ? sgBpLevel(saved.value, saved.value2 ?? 0, t)
      : sgSugarLevel(saved.value, saved.context, t);
  // A very low or very high reading reaches linked family once a day, if turned on, without numbers.
  if (
    plan.familyAlerts &&
    (level === "check" || (level === "low" && type === "sugar")) &&
    (await claim(db, userId, `sgal:${userId}:${today}`, now))
  ) {
    const helpers = await careHelpersOf(db, userId);
    if (helpers.length) {
      const person = await db.user.findUnique({
        where: { id: userId },
        select: { name: true },
      });
      const who = personFirstName(person?.name);
      const what =
        type === "bp"
          ? "a blood pressure reading that needs a look"
          : level === "low"
            ? "a low sugar reading"
            : "a very high sugar reading";
      for (const h of helpers)
        await notifyUser(
          db,
          {
            userId: h.userId,
            kind: "health",
            title: `${who} logged ${what}`,
            body: `${who} asked us to tell you about readings like this. A quick call to check they are feeling all right may help.`,
            href: `/patient/caring/${h.linkId}`,
          },
          { now, push: true },
        ).catch(() => null);
    }
  }
}

/**
 * `{ action: "setup", conditions, lowRisk? }`, `{ action: "reading", type, value, value2?, context?, takenAt? }`,
 * `{ action: "hba1c", value, takenOn }`, `{ action: "foot", result }`, `{ action: "eye", day? }`,
 * `{ action: "targets", targets }`, `{ action: "settings", reminderTime?, familyAlerts?, shareFamily? }`,
 * `{ action: "stop" }` or `{ action: "restart" }`.
 */
export async function updateMySugar(
  db: PrismaClient,
  userId: string,
  input: SugarAction,
  now = new Date(),
) {
  const today = exIstDay(now);
  switch (input?.action) {
    case "setup": {
      const raw = Array.isArray(input.conditions) ? input.conditions : [];
      const conditions = SUGAR_CONDITIONS.filter((c) => raw.includes(c));
      if (!conditions.length) throw bad("Pick diabetes, BP or both.");
      const data = {
        conditions,
        lowRisk: input.lowRisk === true,
        status: "active",
      };
      await db.sugarPlan.upsert({
        where: { userId },
        create: { userId, ...data },
        update: data,
      });
      break;
    }
    case "reading":
      await logReading(db, userId, input, today, now);
      break;
    case "hba1c": {
      await activePlan(db, userId);
      const v = Number(input.value);
      if (!Number.isFinite(v) || v < 3 || v > 20)
        throw bad("HbA1c is usually between 4 and 15 %.");
      const day = String(input.takenOn ?? today);
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
        day > today ||
        day < exAddDays(today, -730)
      )
        throw bad("Pick the test date, in the last 2 years.");
      await db.labValue.create({
        data: {
          ownerUserId: userId,
          test: "hba1c",
          value: Math.round(v * 10) / 10,
          takenOn: new Date(`${day}T00:00:00Z`),
        },
      });
      break;
    }
    case "foot": {
      await activePlan(db, userId);
      const result = String(input.result ?? "");
      if (result !== "ok" && result !== "concern")
        throw bad("Tell us how your feet looked.");
      await db.sugarCheck.upsert({
        where: { userId_kind_day: { userId, kind: "foot", day: today } },
        create: { userId, kind: "foot", day: today, result },
        update: { result },
      });
      break;
    }
    case "eye": {
      await activePlan(db, userId);
      const day = input.day ? String(input.day) : today;
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
        day > today ||
        day < exAddDays(today, -EYE_EVERY_DAYS)
      )
        throw bad("Pick the date of your eye test, in the last year.");
      await db.sugarCheck.upsert({
        where: { userId_kind_day: { userId, kind: "eye", day } },
        create: { userId, kind: "eye", day, result: "done" },
        update: {},
      });
      break;
    }
    case "targets": {
      const plan = await activePlan(db, userId);
      if (plan.targetsByDoctorId)
        throw bad("Your doctor set these targets. Ask them to change them.");
      const t = readTargets(
        (input.targets ?? {}) as Record<string, unknown>,
        targetsOf(plan),
      );
      await db.sugarPlan.update({ where: { userId }, data: t });
      break;
    }
    case "settings": {
      await activePlan(db, userId);
      const data: {
        reminderTime?: string | null;
        familyAlerts?: boolean;
        shareFamily?: boolean;
      } = {};
      if ("reminderTime" in input) {
        if (input.reminderTime == null || input.reminderTime === "")
          data.reminderTime = null;
        else if (hhmm(input.reminderTime) == null)
          throw bad("Use a time like 08:00.");
        else data.reminderTime = String(input.reminderTime).trim();
      }
      if (typeof input.familyAlerts === "boolean")
        data.familyAlerts = input.familyAlerts;
      if (typeof input.shareFamily === "boolean")
        data.shareFamily = input.shareFamily;
      if (!Object.keys(data).length) throw bad("Nothing to change.");
      await db.sugarPlan.update({ where: { userId }, data });
      break;
    }
    case "stop":
      await activePlan(db, userId);
      await db.sugarPlan.update({
        where: { userId },
        data: { status: "stopped" },
      });
      break;
    case "restart": {
      const plan = await db.sugarPlan.findUnique({ where: { userId } });
      if (!plan) throw bad("Start Steady sugar first.");
      await db.sugarPlan.update({
        where: { userId },
        data: { status: "active" },
      });
      break;
    }
    default:
      throw bad("Unknown action.");
  }
  return sugarView(db, userId, now);
}

// ---------------------------------------------------------------------------
// Sweep

/**
 * Sweep step, at most one note per person per run:
 * - the daily reminder in the hour after the time the person picked, if
 *   nothing is logged today;
 * - 10 am to 7 pm on Sundays, the foot check when it is due (diabetes);
 * - 10 am to 7 pm, once per due date, the HbA1c test when it is due (diabetes).
 */
export async function sendSugarNotes(db: PrismaClient, now = new Date()) {
  let sent = 0;
  let cursor: string | undefined;
  // Pages in id order so everyone is reached, however many there are.
  for (;;) {
    const plans = await db.sugarPlan.findMany({
      where: { status: "active" },
      orderBy: { id: "asc" },
      take: 5000,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    if (!plans.length) break;
    sent += await sugarNotesFor(db, plans, now);
    if (plans.length < 5000) break;
    cursor = plans[plans.length - 1]!.id;
  }
  return { sugarNotes: sent };
}

async function sugarNotesFor(
  db: PrismaClient,
  plans: Awaited<ReturnType<PrismaClient["sugarPlan"]["findMany"]>>,
  now: Date,
) {
  const minute = istMinuteOf(now);
  const today = exIstDay(now);
  const ids = plans.map((p) => p.userId);
  const startToday = new Date(`${today}T00:00:00+05:30`);
  const [todays, feet, a1cs] = await Promise.all([
    db.vitalReading.findMany({
      where: {
        ownerUserId: { in: ids },
        familyMemberId: null,
        type: { in: ["sugar", "bp"] },
        takenAt: { gte: startToday },
      },
      select: { ownerUserId: true },
      distinct: ["ownerUserId"],
    }),
    db.sugarCheck.groupBy({
      by: ["userId"],
      where: { userId: { in: ids }, kind: "foot" },
      _max: { day: true },
    }),
    db.labValue.groupBy({
      by: ["ownerUserId"],
      where: { ownerUserId: { in: ids }, familyMemberId: null, test: "hba1c" },
      _max: { takenOn: true },
    }),
  ]);
  const logged = new Set(todays.map((r) => r.ownerUserId));
  const lastFoot = new Map(feet.map((f) => [f.userId, f._max.day]));
  const lastA1c = new Map(
    a1cs.map((a) => [
      a.ownerUserId,
      a._max.takenOn ? a._max.takenOn.toISOString().slice(0, 10) : null,
    ]),
  );
  const daytime = minute >= 10 * 60 && minute < 19 * 60;
  const sunday = new Date(`${today}T00:00:00Z`).getUTCDay() === 0;
  let sent = 0;
  for (const p of plans) {
    const diabetes = p.conditions.includes("diabetes");
    const rem = hhmm(p.reminderTime);
    if (
      rem != null &&
      minute >= rem &&
      minute < rem + 60 &&
      !logged.has(p.userId) &&
      (await claim(db, p.userId, `sgr:${p.userId}:${today}`, now))
    ) {
      await notifyUser(
        db,
        {
          userId: p.userId,
          kind: "reminder",
          title: diabetes
            ? "Time for your sugar reading"
            : "Time for your BP reading",
          body: "A quick reading keeps your week steady. It takes a few seconds to log.",
          href: "/patient/sugar",
        },
        { now, push: true },
      ).catch(() => null);
      sent++;
      continue;
    }
    if (!diabetes || !daytime) continue;
    const foot = lastFoot.get(p.userId) ?? null;
    if (
      sunday &&
      (!foot || foot <= exAddDays(today, -FOOT_EVERY_DAYS)) &&
      (await claim(db, p.userId, `sgf:${p.userId}:${today}`, now))
    ) {
      await notifyUser(
        db,
        {
          userId: p.userId,
          kind: "reminder",
          title: "Your weekly foot check",
          body: "Two minutes to look at your feet for cuts, blisters or redness.",
          href: "/patient/sugar",
        },
        { now, push: false },
      ).catch(() => null);
      sent++;
      continue;
    }
    const a1c = lastA1c.get(p.userId) ?? null;
    const due = a1c ? exAddDays(a1c, HBA1C_EVERY_DAYS) : null;
    if (
      (!due || due <= today) &&
      exIstDay(p.createdAt) <= exAddDays(today, -3) &&
      (await claim(db, p.userId, `sga:${p.userId}:${due ?? "none"}`, now))
    ) {
      await notifyUser(
        db,
        {
          userId: p.userId,
          kind: "reminder",
          title: "Your HbA1c test is due",
          body: "This blood test shows your average sugar over 3 months. Add the result here once you have it.",
          href: "/patient/sugar",
        },
        { now, push: false },
      ).catch(() => null);
      sent++;
    }
  }
  return sent;
}
