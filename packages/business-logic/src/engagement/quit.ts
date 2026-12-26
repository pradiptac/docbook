import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { careHelpersOf, istMinuteOf, personFirstName } from "./daily-checkin";
import { dayLabel, daysBetween, exAddDays, exIstDay } from "./exercises";
import { notifyUser } from "./inbox";
import {
  QUIT_CERT_DAYS,
  QUIT_POINT_STEPS,
  STAY_ANSWERS,
  STAY_ANSWER_LABEL,
  STAY_CHECKS,
  quitDayReached,
  stayCheckDue,
  type StayAnswer,
} from "./quit-rewards";

/**
 * Plan N1: a quit-tobacco companion. The person picks what they use
 * (cigarettes, bidi, gutka or khaini, paan with tobacco), how much and what
 * it costs, a quit date and their reasons. Each day they tick tobacco-free,
 * a slip or back to using, with how strong cravings were and what set them
 * off. A slip is noted, not a reason to start the count again. Linked family
 * get gentle notes at milestones; slips reach them only if the person turns
 * that on.
 */

export const QUIT_PRODUCTS = [
  "cigarette",
  "bidi",
  "smokeless",
  "paan",
] as const;
export type QuitProduct = (typeof QUIT_PRODUCTS)[number];
export const QUIT_PRODUCT_LABEL: Record<QuitProduct, string> = {
  cigarette: "Cigarettes",
  bidi: "Bidi",
  smokeless: "Gutka or khaini",
  paan: "Paan with tobacco",
};

export const QUIT_REASONS = [
  "family",
  "child",
  "money",
  "breath",
  "heart",
  "mouth",
  "fitness",
  "doctor",
] as const;
export type QuitReason = (typeof QUIT_REASONS)[number];

export const QUIT_TRIGGERS = [
  "tea",
  "meals",
  "waking",
  "stress",
  "friends",
  "alcohol",
  "boredom",
  "work",
] as const;
export type QuitTrigger = (typeof QUIT_TRIGGERS)[number];

export const QUIT_STATUSES = ["free", "slip", "used"] as const;
export type QuitStatus = (typeof QUIT_STATUSES)[number];

/** India's national tobacco quitline (toll-free). */
export const QUITLINE = { number: "1800-11-2356", tel: "18001122356" };

/** Tobacco-free days that earn a note. */
export const QUIT_MILESTONES = [1, 3, 7, 14, 30, 60, 90, 180, 365] as const;

/**
 * What happens in the body after the last use (WHO, "Tobacco: health
 * benefits of smoking cessation", and for smokeless tobacco the US NCI).
 * `day` counts from the quit date; `for` limits an item to smoked or
 * smokeless tobacco.
 */
export const QUIT_TIMELINE: {
  key: string;
  day: number;
  when: string;
  whenHi: string;
  for: "all" | "smoke" | "smokeless";
  text: string;
  textHi: string;
}[] = [
  {
    key: "heart20m",
    day: 0,
    when: "20 minutes",
    whenHi: "20 मिनट",
    for: "smoke",
    text: "Heart rate and blood pressure start to come down",
    textHi: "दिल की धड़कन और ब्लड प्रेशर कम होने लगते हैं",
  },
  {
    key: "co12h",
    day: 1,
    when: "12 hours",
    whenHi: "12 घंटे",
    for: "smoke",
    text: "Carbon monoxide in the blood drops to normal",
    textHi: "खून में कार्बन मोनोऑक्साइड सामान्य हो जाती है",
  },
  {
    key: "taste3d",
    day: 3,
    when: "2 to 3 days",
    whenHi: "2 से 3 दिन",
    for: "all",
    text: "Taste and smell start to get better",
    textHi: "स्वाद और सूंघने की शक्ति बेहतर होने लगती है",
  },
  {
    key: "mouth3w",
    day: 21,
    when: "2 to 4 weeks",
    whenHi: "2 से 4 हफ़्ते",
    for: "smokeless",
    text: "Mouth sores and sore gums start to heal",
    textHi: "मुँह के छाले और मसूड़ों की तकलीफ़ ठीक होने लगती है",
  },
  {
    key: "lungs2w",
    day: 14,
    when: "2 to 12 weeks",
    whenHi: "2 से 12 हफ़्ते",
    for: "smoke",
    text: "Blood flow gets better and the lungs work better",
    textHi: "खून का बहाव और फेफड़ों का काम बेहतर होता है",
  },
  {
    key: "cough1m",
    day: 30,
    when: "1 to 9 months",
    whenHi: "1 से 9 महीने",
    for: "smoke",
    text: "Coughing and shortness of breath get less",
    textHi: "खाँसी और साँस फूलना कम होता है",
  },
  {
    key: "heart1y",
    day: 365,
    when: "1 year",
    whenHi: "1 साल",
    for: "smoke",
    text: "The risk of heart disease is about half that of someone who still smokes",
    textHi: "दिल की बीमारी का खतरा धूम्रपान करने वाले से लगभग आधा रह जाता है",
  },
  {
    key: "mouthCancer",
    day: 365,
    when: "1 year and on",
    whenHi: "1 साल और आगे",
    for: "smokeless",
    text: "The risk of mouth cancer keeps going down the longer you stay off tobacco",
    textHi: "जितना लंबा तंबाकू से दूर रहें, मुँह के कैंसर का खतरा उतना कम होता जाता है",
  },
  {
    key: "stroke5y",
    day: 1826,
    when: "5 to 15 years",
    whenHi: "5 से 15 साल",
    for: "smoke",
    text: "The risk of stroke falls to that of someone who never smoked",
    textHi: "स्ट्रोक का खतरा कभी धूम्रपान न करने वाले जितना रह जाता है",
  },
  {
    key: "lung10y",
    day: 3652,
    when: "10 years",
    whenHi: "10 साल",
    for: "smoke",
    text: "The risk of lung cancer is about half that of someone who still smokes",
    textHi: "फेफड़ों के कैंसर का खतरा लगभग आधा रह जाता है",
  },
];

const bad = (msg: string) =>
  new AuthorizationError("VALIDATION_ERROR", msg, 400);

type DayRow = { day: string; status: string };

/**
 * Pure: progress for one attempt. Past days with nothing ticked count as
 * tobacco-free (the count carries on); today counts once ticked free. Slips
 * and days back to using don't count, and the streak runs since the last one.
 */
export function quitProgress(
  plan: { quitDate: string; costPerDay: number; perDay: number },
  days: DayRow[],
  today: string,
) {
  const byDay = new Map(days.map((d) => [d.day, d.status]));
  const started = plan.quitDate <= today;
  if (!started)
    return {
      started,
      daysToGo: daysBetween(today, plan.quitDate),
      sinceQuit: 0,
      freeDays: 0,
      slips: 0,
      usedDays: 0,
      streak: 0,
      moneySaved: 0,
      notUsed: 0,
    };
  const sinceQuit = daysBetween(plan.quitDate, today);
  let freeDays = 0;
  let slips = 0;
  let usedDays = 0;
  for (let i = 0; i <= sinceQuit; i++) {
    const d = exAddDays(plan.quitDate, i);
    const s = byDay.get(d);
    if (s === "slip") slips++;
    else if (s === "used") usedDays++;
    else if (s === "free" || d < today) freeDays++;
  }
  let streak = 0;
  for (
    let d = byDay.get(today) === "free" ? today : exAddDays(today, -1);
    d >= plan.quitDate;
    d = exAddDays(d, -1)
  ) {
    const s = byDay.get(d);
    if (s === "slip" || s === "used") break;
    streak++;
  }
  return {
    started,
    daysToGo: 0,
    sinceQuit,
    freeDays,
    slips,
    usedDays,
    streak,
    moneySaved: freeDays * plan.costPerDay,
    notUsed: freeDays * plan.perDay,
  };
}

/** Pure: the largest milestone reached, if any. */
export function quitMilestone(freeDays: number): number | null {
  let hit: number | null = null;
  for (const m of QUIT_MILESTONES) if (freeDays >= m) hit = m;
  return hit;
}

/** Pure: "₹4,500". */
export function rupees(n: number) {
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

function smokes(products: string[]) {
  return products.some((p) => p === "cigarette" || p === "bidi");
}
function chews(products: string[]) {
  return products.some((p) => p === "smokeless" || p === "paan");
}

/** Pure: the timeline for what they used, each item with its date and whether it has passed. */
export function quitTimeline(
  products: string[],
  quitDate: string,
  today: string,
) {
  const s = smokes(products);
  const c = chews(products);
  return QUIT_TIMELINE.filter(
    (t) =>
      t.for === "all" ||
      (t.for === "smoke" && s) ||
      (t.for === "smokeless" && c),
  )
    .map((t) => {
      const date = exAddDays(quitDate, t.day);
      return {
        key: t.key,
        when: t.when,
        whenHi: t.whenHi,
        text: t.text,
        textHi: t.textHi,
        dateLabel: dayLabel(date),
        reached: date <= today && quitDate <= today,
        day: t.day,
      };
    })
    .sort((a, b) => a.day - b.day);
}

function pick<T extends string>(raw: unknown, allowed: readonly T[]): T[] {
  if (!Array.isArray(raw)) return [];
  const ok = new Set<string>(allowed);
  return [...new Set(raw.map(String))].filter((x): x is T => ok.has(x));
}

function readQuitDate(
  raw: unknown,
  today: string,
  back: number,
  ahead: number,
) {
  const day = raw == null || raw === "" ? today : String(raw);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw bad("Pick a quit date.");
  if (day < exAddDays(today, -back))
    throw bad(`The quit date can be at most ${back} days ago.`);
  if (day > exAddDays(today, ahead))
    throw bad(`Pick a quit date within the next ${ahead} days.`);
  return day;
}

function readCount(raw: unknown, msg: string, max: number) {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > max) throw bad(msg);
  return n;
}

async function quitView(db: PrismaClient, userId: string, now: Date) {
  const today = exIstDay(now);
  const [person, plan, helpers] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    db.quitPlan.findUnique({ where: { userId } }),
    careHelpersOf(db, userId),
  ]);
  const base = {
    name: person?.name ?? "",
    firstName: personFirstName(person?.name),
    today,
    todayLabel: dayLabel(today),
    helpers: helpers.map((h) => ({ name: h.name, relation: h.relation })),
    products: QUIT_PRODUCTS.map((k) => ({
      key: k,
      label: QUIT_PRODUCT_LABEL[k],
    })),
    reasons: [...QUIT_REASONS],
    triggers: [...QUIT_TRIGGERS],
    quitline: QUITLINE,
    milestones: [...QUIT_MILESTONES],
  };
  if (!plan)
    return {
      ...base,
      plan: null,
      progress: null,
      todayDay: null,
      yesterdayOpen: false,
      last14: [],
      topTriggers: [],
      timeline: [],
      certificate: null,
      stayCheck: null,
      stays: [],
      points: 0,
    };
  const [days, followups, earned] = await Promise.all([
    db.quitDay.findMany({
      where: { userId, attempt: plan.attempt },
      orderBy: { day: "desc" },
      take: 400,
    }),
    db.quitFollowup.findMany({
      where: { userId, attempt: plan.attempt },
      orderBy: { checkpoint: "asc" },
    }),
    db.carePointEntry.aggregate({
      where: {
        userId,
        reason: { in: QUIT_POINT_STEPS.map((x) => x.reason) },
        refId: { startsWith: `${plan.id}:` },
      },
      _sum: { points: true },
    }),
  ]);
  const p = quitProgress(plan, days, today);
  const todayRow = days.find((d) => d.day === today) ?? null;
  const recent = days.filter((d) => d.day >= exAddDays(today, -13));
  const triggerCount = new Map<string, number>();
  for (const d of recent)
    for (const t of d.triggers)
      triggerCount.set(t, (triggerCount.get(t) ?? 0) + 1);
  const byDay = new Map(days.map((d) => [d.day, d]));
  const last14 = Array.from({ length: 14 }, (_, i) => {
    const day = exAddDays(today, i - 13);
    const r = byDay.get(day);
    return {
      day,
      label: dayLabel(day),
      state: (day < plan.quitDate
        ? "before"
        : r
          ? r.status
          : day === today
            ? "open"
            : "blank") as "before" | "open" | "blank" | QuitStatus,
      cravings: r?.cravings ?? null,
    };
  });
  const next = QUIT_MILESTONES.find((m) => m > p.freeDays) ?? null;
  return {
    ...base,
    plan: {
      products: plan.products as QuitProduct[],
      productLabels: plan.products.map(
        (k) => QUIT_PRODUCT_LABEL[k as QuitProduct] ?? k,
      ),
      perDay: plan.perDay,
      costPerDay: plan.costPerDay,
      quitDate: plan.quitDate,
      quitDateLabel: dayLabel(plan.quitDate),
      reasons: plan.reasons as QuitReason[],
      status: plan.status as "active" | "ended",
      attempt: plan.attempt,
      familyNotes: plan.familyNotes,
      slipAlerts: plan.slipAlerts,
      smokes: smokes(plan.products),
    },
    progress: {
      ...p,
      moneyLabel: rupees(p.moneySaved),
      milestone: quitMilestone(p.freeDays),
      next,
      nextIn: next == null ? null : next - p.freeDays,
    },
    todayDay: todayRow
      ? {
          status: todayRow.status as QuitStatus,
          cravings: todayRow.cravings,
          triggers: todayRow.triggers as QuitTrigger[],
          note: todayRow.note,
        }
      : null,
    yesterdayOpen:
      p.started &&
      exAddDays(today, -1) >= plan.quitDate &&
      !byDay.has(exAddDays(today, -1)),
    last14,
    topTriggers: [...triggerCount.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([key, count]) => ({ key: key as QuitTrigger, count })),
    timeline: quitTimeline(plan.products, plan.quitDate, today),
    certificate:
      plan.status === "active" && p.freeDays >= QUIT_CERT_DAYS
        ? (() => {
            const reached = quitDayReached(
              plan.quitDate,
              days,
              today,
              QUIT_CERT_DAYS,
            )!;
            return { reached, reachedLabel: dayLabel(reached) };
          })()
        : null,
    stayCheck: (() => {
      const cp = stayCheckDue(
        plan,
        followups.map((f) => f.checkpoint),
        today,
      );
      if (cp == null) return null;
      const c = STAY_CHECKS.find((x) => x.checkpoint === cp)!;
      return { checkpoint: cp, label: c.label };
    })(),
    stays: followups.map((f) => ({
      checkpoint: f.checkpoint,
      answer: f.answer as StayAnswer,
      answerLabel: STAY_ANSWER_LABEL[f.answer as StayAnswer] ?? f.answer,
      dayLabel: dayLabel(f.day),
    })),
    points: earned._sum.points ?? 0,
  };
}

export type QuitView = Awaited<ReturnType<typeof quitView>>;

export async function myQuit(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  return quitView(db, userId, now);
}

export type QuitAction = {
  action?: unknown;
  products?: unknown;
  perDay?: unknown;
  costPerDay?: unknown;
  quitDate?: unknown;
  reasons?: unknown;
  day?: unknown;
  status?: unknown;
  cravings?: unknown;
  triggers?: unknown;
  note?: unknown;
  familyNotes?: unknown;
  slipAlerts?: unknown;
  checkpoint?: unknown;
  answer?: unknown;
};

/** Make or change a quit plan for `userId` (also used when a doctor starts one at a visit). */
export async function setupQuitPlan(
  db: PrismaClient,
  userId: string,
  input: QuitAction,
  today: string,
) {
  const products = pick(input.products, QUIT_PRODUCTS);
  if (!products.length) throw bad("Pick what you use.");
  const perDay = readCount(
    input.perDay,
    "How many a day? Use a number from 1 to 200.",
    200,
  );
  if (perDay < 1) throw bad("How many a day? Use a number from 1 to 200.");
  const costPerDay = readCount(
    input.costPerDay,
    "Rupees a day: use a number from 0 to 5000.",
    5000,
  );
  const quitDate = readQuitDate(input.quitDate, today, 30, 30);
  const reasons = pick(input.reasons, QUIT_REASONS);
  const existing = await db.quitPlan.findUnique({ where: { userId } });
  const data = {
    products,
    perDay,
    costPerDay,
    quitDate,
    reasons,
    status: "active",
  };
  if (existing)
    await db.quitPlan.update({
      where: { userId },
      data:
        existing.quitDate !== quitDate || existing.status !== "active"
          ? { ...data, attempt: existing.attempt + 1 }
          : data,
    });
  else await db.quitPlan.create({ data: { userId, ...data } });
}

async function logDay(
  db: PrismaClient,
  userId: string,
  input: QuitAction,
  today: string,
  now: Date,
) {
  const plan = await db.quitPlan.findUnique({ where: { userId } });
  if (!plan || plan.status !== "active")
    throw bad("Set up your quit plan first.");
  const day = input.day == null || input.day === "" ? today : String(input.day);
  if (day !== today && day !== exAddDays(today, -1))
    throw bad("You can tick today or yesterday.");
  if (day < plan.quitDate) throw bad("That day is before your quit date.");
  const status = String(input.status ?? "");
  if (!(QUIT_STATUSES as readonly string[]).includes(status))
    throw bad("Pick tobacco-free, a slip or back to using.");
  const cravings =
    input.cravings == null
      ? 0
      : readCount(input.cravings, "Cravings: 0 to 3.", 3);
  const triggers = pick(input.triggers, QUIT_TRIGGERS);
  const note =
    typeof input.note === "string" && input.note.trim()
      ? input.note.trim().slice(0, 300)
      : null;
  const before = await db.quitDay.findUnique({
    where: { userId_day: { userId, day } },
    select: { status: true },
  });
  await db.quitDay.upsert({
    where: { userId_day: { userId, day } },
    create: {
      userId,
      day,
      attempt: plan.attempt,
      status,
      cravings,
      triggers,
      note,
    },
    update: { attempt: plan.attempt, status, cravings, triggers, note },
  });
  // Slips reach the family only if the person asked for that, and only once per day.
  if (
    status !== "free" &&
    plan.slipAlerts &&
    before?.status !== status &&
    (await claim(db, userId, `qsal:${userId}:${today}`, now))
  ) {
    const helpers = await careHelpersOf(db, userId);
    if (!helpers.length) return;
    const person = await db.user.findUnique({
      where: { id: userId },
      select: { name: true },
    });
    const who = personFirstName(person?.name);
    const when = day === today ? "today" : "yesterday";
    for (const h of helpers)
      await notifyUser(
        db,
        {
          userId: h.userId,
          kind: "health",
          title:
            status === "slip"
              ? `${who} had a slip ${when}`
              : `${who} used tobacco again ${when}`,
          body: "Quitting often takes a few tries. A kind word or a short walk together helps more than a telling-off.",
          href: `/patient/caring/${h.linkId}`,
        },
        { now, push: true },
      ).catch(() => null);
  }
}

async function settings(db: PrismaClient, userId: string, input: QuitAction) {
  const data: { familyNotes?: boolean; slipAlerts?: boolean } = {};
  if (typeof input.familyNotes === "boolean")
    data.familyNotes = input.familyNotes;
  if (typeof input.slipAlerts === "boolean") data.slipAlerts = input.slipAlerts;
  if (!Object.keys(data).length) throw bad("Nothing to change.");
  const r = await db.quitPlan.updateMany({ where: { userId }, data });
  if (!r.count) throw bad("Set up your quit plan first.");
}

async function restart(
  db: PrismaClient,
  userId: string,
  input: QuitAction,
  today: string,
) {
  const plan = await db.quitPlan.findUnique({ where: { userId } });
  if (!plan) throw bad("Set up your quit plan first.");
  const quitDate = readQuitDate(input.quitDate, today, 0, 30);
  await db.quitPlan.update({
    where: { userId },
    data: { quitDate, status: "active", attempt: plan.attempt + 1 },
  });
}

/** Plan N3: the person's answer to "are you still tobacco-free?" at 6 or 12 months. */
async function answerStay(
  db: PrismaClient,
  userId: string,
  input: QuitAction,
  today: string,
) {
  const plan = await db.quitPlan.findUnique({ where: { userId } });
  if (!plan) throw bad("Set up your quit plan first.");
  const checkpoint = Number(input.checkpoint);
  const c = STAY_CHECKS.find((x) => x.checkpoint === checkpoint);
  if (!c) throw bad("Pick the 6-month or 1-year check.");
  if (plan.quitDate > exAddDays(today, -c.days))
    throw bad(`It isn't ${c.label} since your quit date yet.`);
  const answer = String(input.answer ?? "");
  if (!(STAY_ANSWERS as readonly string[]).includes(answer))
    throw bad("Pick an answer.");
  await db.quitFollowup.upsert({
    where: {
      userId_attempt_checkpoint: { userId, attempt: plan.attempt, checkpoint },
    },
    create: { userId, attempt: plan.attempt, checkpoint, answer, day: today },
    update: { answer, day: today },
  });
}

/**
 * `{ action: "setup", products, perDay, costPerDay, quitDate, reasons }`,
 * `{ action: "day", day?, status, cravings?, triggers?, note? }`,
 * `{ action: "settings", familyNotes?, slipAlerts? }`,
 * `{ action: "restart", quitDate }`, `{ action: "end" }` or
 * `{ action: "stay", checkpoint: 6 | 12, answer: "free" | "slips" | "using" }`.
 */
export async function updateMyQuit(
  db: PrismaClient,
  userId: string,
  input: QuitAction,
  now = new Date(),
) {
  const today = exIstDay(now);
  switch (input?.action) {
    case "setup":
      await setupQuitPlan(db, userId, input, today);
      break;
    case "day":
      await logDay(db, userId, input, today, now);
      break;
    case "settings":
      await settings(db, userId, input);
      break;
    case "restart":
      await restart(db, userId, input, today);
      break;
    case "stay":
      await answerStay(db, userId, input, today);
      break;
    case "end": {
      const r = await db.quitPlan.updateMany({
        where: { userId },
        data: { status: "ended" },
      });
      if (!r.count) throw bad("Set up your quit plan first.");
      break;
    }
    default:
      throw bad("Unknown action.");
  }
  return quitView(db, userId, now);
}

async function claim(db: PrismaClient, userId: string, key: string, now: Date) {
  const r = await db.patientMoment.createMany({
    data: [{ userId, key, notifiedAt: now }],
    skipDuplicates: true,
  });
  return r.count > 0;
}

const MILESTONE_TEXT: Record<number, string> = {
  1: "The first day is often the hardest. Well done.",
  3: "Nicotine is mostly out of the body by now, and cravings often ease after this.",
  7: "A whole week. Cravings usually get shorter from here.",
  14: "Two weeks. Your breathing and blood flow are already getting better.",
  30: "One month. People who reach a month are far more likely to stay quit.",
  60: "Two months. Keep the plan for the hard moments close.",
  90: "Three months. This is a big step.",
  180: "Six months tobacco-free.",
  365: "One whole year tobacco-free.",
};

/**
 * Sweep step, 9 am to 8 pm India time:
 * - the morning of the quit date, a note to start the day well;
 * - each new milestone of tobacco-free days, a note to the person and, if
 *   they allow it, to their linked family;
 * - at 6 and 12 months, the question "are you still tobacco-free?";
 * - from 7 pm in the first 30 days, a gentle reminder to tick today.
 */
export async function sendQuitNotes(db: PrismaClient, now = new Date()) {
  const minute = istMinuteOf(now);
  if (minute < 9 * 60 || minute >= 20 * 60) return { quitNotes: 0 };
  const today = exIstDay(now);
  let sent = 0;
  let cursor: string | undefined;
  // Pages in id order so every active plan is reached, however many there are.
  for (;;) {
    const plans = await db.quitPlan.findMany({
      where: { status: "active", quitDate: { lte: today } },
      orderBy: { id: "asc" },
      take: 5000,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    if (!plans.length) break;
    sent += await quitNotesFor(db, plans, minute, today, now);
    if (plans.length < 5000) break;
    cursor = plans[plans.length - 1]!.id;
  }
  return { quitNotes: sent };
}

async function quitNotesFor(
  db: PrismaClient,
  plans: Awaited<ReturnType<PrismaClient["quitPlan"]["findMany"]>>,
  minute: number,
  today: string,
  now: Date,
) {
  // Progress only reads days from the quit date on, so older history is not loaded.
  const fromDay = plans.reduce(
    (m, p) => (p.quitDate < m ? p.quitDate : m),
    today,
  );
  const allDays = await db.quitDay.findMany({
    where: {
      userId: { in: plans.map((p) => p.userId) },
      day: { gte: fromDay },
    },
    select: { userId: true, day: true, status: true, attempt: true },
  });
  const daysByUser = new Map<string, typeof allDays>();
  for (const d of allDays) {
    const list = daysByUser.get(d.userId);
    if (list) list.push(d);
    else daysByUser.set(d.userId, [d]);
  }
  const followups = await db.quitFollowup.findMany({
    where: { userId: { in: plans.map((p) => p.userId) } },
    select: { userId: true, attempt: true, checkpoint: true },
  });
  let sent = 0;
  for (const plan of plans) {
    const days = (daysByUser.get(plan.userId) ?? []).filter(
      (d) => d.attempt === plan.attempt,
    );
    const tag = `${plan.id}:${plan.attempt}`;
    if (plan.quitDate === today) {
      if (await claim(db, plan.userId, `qd:${tag}`, now)) {
        await notifyUser(
          db,
          {
            userId: plan.userId,
            kind: "reminder",
            title: "Today is your quit day",
            body: `Keep water and something to chew close. If a craving comes, wait it out: it usually passes in a few minutes. Quitline: ${QUITLINE.number}.`,
            href: "/patient/quit",
          },
          { now, push: true },
        ).catch(() => null);
        sent++;
      }
      continue;
    }
    const p = quitProgress(plan, days, today);
    const m = quitMilestone(p.freeDays);
    if (m != null && (await claim(db, plan.userId, `qm:${tag}:${m}`, now))) {
      // Smaller milestones not yet claimed are skipped, so nobody gets a pile of notes.
      await db.patientMoment.createMany({
        data: QUIT_MILESTONES.filter((x) => x < m).map((x) => ({
          userId: plan.userId,
          key: `qm:${tag}:${x}`,
          notifiedAt: now,
        })),
        skipDuplicates: true,
      });
      const saved = plan.costPerDay ? ` and saved ${rupees(p.moneySaved)}` : "";
      await notifyUser(
        db,
        {
          userId: plan.userId,
          kind: "health",
          title: `${m} ${m === 1 ? "day" : "days"} tobacco-free`,
          body: `You have stayed off tobacco for ${p.freeDays} ${p.freeDays === 1 ? "day" : "days"}${saved}. ${MILESTONE_TEXT[m]}`,
          href: "/patient/quit",
        },
        { now, push: true },
      ).catch(() => null);
      sent++;
      if (plan.familyNotes) {
        const helpers = await careHelpersOf(db, plan.userId);
        if (helpers.length) {
          const person = await db.user.findUnique({
            where: { id: plan.userId },
            select: { name: true },
          });
          const who = personFirstName(person?.name);
          for (const h of helpers)
            await notifyUser(
              db,
              {
                userId: h.userId,
                kind: "health",
                title: `${who} is ${m} ${m === 1 ? "day" : "days"} tobacco-free`,
                body: `${who} is working hard at quitting tobacco. A call or a kind word today would mean a lot.`,
                href: `/patient/caring/${h.linkId}`,
              },
              { now, push: false },
            ).catch(() => null);
        }
      }
      continue;
    }
    // Plan N3: at 6 and 12 months, ask once whether they are still tobacco-free.
    const answered = followups
      .filter((f) => f.userId === plan.userId && f.attempt === plan.attempt)
      .map((f) => f.checkpoint);
    const cp = stayCheckDue(plan, answered, today);
    if (cp != null && (await claim(db, plan.userId, `qs:${tag}:${cp}`, now))) {
      const c = STAY_CHECKS.find((x) => x.checkpoint === cp)!;
      await notifyUser(
        db,
        {
          userId: plan.userId,
          kind: "health",
          title: `${c.label} since your quit date`,
          body: "Are you still tobacco-free? Tap to answer: it takes a second and helps your doctor.",
          href: "/patient/quit",
        },
        { now, push: true },
      ).catch(() => null);
      sent++;
      continue;
    }
    if (
      minute >= 19 * 60 &&
      p.sinceQuit <= 30 &&
      !days.some((d) => d.day === today) &&
      (await claim(db, plan.userId, `qr:${plan.id}:${today}`, now))
    ) {
      await notifyUser(
        db,
        {
          userId: plan.userId,
          kind: "reminder",
          title: "How did today go?",
          body: "Tick today in your quit plan. A slip is fine to note: it helps you spot what sets off cravings.",
          href: "/patient/quit",
        },
        { now, push: false },
      ).catch(() => null);
      sent++;
    }
  }
  return sent;
}

/**
 * Plan N3: the 90-day certificate, or null if the person hasn't reached 90
 * tobacco-free days on their current attempt.
 */
export async function quitCertificate(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  const today = exIstDay(now);
  const plan = await db.quitPlan.findUnique({ where: { userId } });
  if (!plan || plan.status !== "active") return null;
  const days = await db.quitDay.findMany({
    where: { userId, attempt: plan.attempt },
    select: { day: true, status: true },
  });
  const reached = quitDayReached(plan.quitDate, days, today, QUIT_CERT_DAYS);
  if (!reached) return null;
  const [person, doctor] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    plan.startedByDoctorId
      ? db.doctorProfile.findUnique({
          where: { id: plan.startedByDoctorId },
          select: { user: { select: { name: true } } },
        })
      : null,
  ]);
  return {
    name: person?.name?.trim() || "You",
    productLabels: plan.products.map(
      (k) => QUIT_PRODUCT_LABEL[k as QuitProduct] ?? k,
    ),
    fromLabel: dayLabel(plan.quitDate),
    reachedLabel: dayLabel(reached),
    moneyLabel: plan.costPerDay ? rupees(plan.costPerDay * QUIT_CERT_DAYS) : null,
    doctorName: doctor?.user?.name ?? null,
    issuedLabel: dayLabel(today),
  };
}
