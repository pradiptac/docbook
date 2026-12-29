import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { notifyUser } from "./inbox";
import {
  dayLabel,
  daysBetween,
  earnsCertificate,
  exAddDays,
  exIstDay,
  planEnd,
} from "./exercises";
import {
  DIET_TEMPLATES,
  FOOD_TIPS,
  FOOD_TYPES,
  MEAL_SLOTS,
  PLATE_GROUPS,
  dietTemplate,
  foodTip,
  mealSlot,
  type FoodType,
  type MealSlot,
  type PlateGroup,
} from "./diet-library";

/**
 * Plan L2: diet plans. The doctor sets a day of meals from a visit, starting
 * from an Indian template (vegetarian, with eggs or non-vegetarian), with foods
 * to keep away from, foods to have more of, and a water target. Once sent, the
 * patient ticks the meals they ate as planned, checks their main plate, counts
 * glasses of water, says whether they kept away from the foods to avoid, and
 * can note their weight.
 */

const CLOSED_VISITS = new Set(["CANCELLED", "EXPIRED", "NO_SHOW", "HELD"]);
const MAX_MEALS = 8;
const MAX_TIPS = 12;
const DAY_MS = 86_400_000;
const PLATE_KEYS = new Set<string>(PLATE_GROUPS.map((g) => g.key));
const BALANCED: PlateGroup[] = ["veg", "protein", "grain"];

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

const WEEKDAY = {
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  hi: ["रवि", "सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"],
};

function weekday(day: string, lang: "en" | "hi") {
  const [y, m, d] = day.split("-").map(Number);
  return WEEKDAY[lang][new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay()]!;
}

/* ------------------------------------------------------------- pure */

type DietLogLike = {
  day: string;
  meals: string[];
  plate: string[];
  water: number;
  avoided: boolean | null;
  weightKg: number | null;
};

/** Pure: a day is done when every meal is ticked and the water target is met, partly when anything is logged. */
export function dietDayState(
  log: DietLogLike | undefined,
  mealIds: string[],
  waterTarget: number,
): "full" | "partly" | "none" {
  if (!log) return "none";
  const meals = log.meals.filter((m) => mealIds.includes(m)).length;
  if (!meals && !log.water && !log.plate.length && log.avoided == null)
    return "none";
  return meals >= mealIds.length && log.water >= waterTarget
    ? "full"
    : "partly";
}

/** Pure: the plate has vegetables, protein and a grain. */
export function plateBalanced(plate: string[]): boolean {
  return BALANCED.every((g) => plate.includes(g));
}

/** Pure: "6:30 am". */
export function mealTimeLabel(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const hh = h! % 12 || 12;
  return `${hh}:${String(m).padStart(2, "0")} ${h! < 12 ? "am" : "pm"}`;
}

/** Pure: how a diet plan is going up to `today`. */
export function dietProgress(
  p: {
    startsOn: string;
    weeks: number;
    mealIds: string[];
    waterGlasses: number;
  },
  logs: DietLogLike[],
  today: string,
) {
  const end = planEnd(p.startsOn, p.weeks);
  const last = today < end ? today : end;
  const elapsed = today < p.startsOn ? 0 : daysBetween(p.startsOn, last) + 1;
  const inWindow = logs
    .filter((l) => l.day >= p.startsOn && l.day <= last)
    .sort((a, b) => a.day.localeCompare(b.day));
  const states = inWindow.map((l) =>
    dietDayState(l, p.mealIds, p.waterGlasses),
  );
  const logged = inWindow.filter((_, i) => states[i] !== "none");
  const full = states.filter((s) => s === "full").length;
  const partly = states.filter((s) => s === "partly").length;
  const avg = (xs: number[]) =>
    xs.length ? xs.reduce((s, n) => s + n, 0) / xs.length : null;
  const avgWater = avg(logged.map((l) => l.water));
  const mealsPct = avg(
    logged.map(
      (l) =>
        l.meals.filter((m) => p.mealIds.includes(m)).length /
        Math.max(1, p.mealIds.length),
    ),
  );
  const weekIndex = elapsed ? Math.floor((elapsed - 1) / 7) : 0;
  const weekStart = exAddDays(p.startsOn, weekIndex * 7);
  const weekDone = inWindow.filter(
    (l, i) =>
      l.day >= weekStart &&
      l.day <= exAddDays(weekStart, 6) &&
      states[i] !== "none",
  ).length;
  const weights = inWindow
    .filter((l) => l.weightKg != null)
    .map((l) => ({ day: l.day, kg: l.weightKg! }));
  return {
    elapsed,
    totalDays: p.weeks * 7,
    logged: logged.length,
    full,
    partly,
    avgWater: avgWater == null ? null : Math.round(avgWater * 10) / 10,
    mealsPct: mealsPct == null ? null : Math.round(mealsPct * 100),
    avoidedDays: inWindow.filter((l) => l.avoided === true).length,
    slipDays: inWindow.filter((l) => l.avoided === false).length,
    balancedDays: inWindow.filter((l) => plateBalanced(l.plate)).length,
    week: {
      index: weekIndex + 1,
      of: p.weeks,
      done: weekDone,
      target: Math.min(7, Math.max(0, elapsed - weekIndex * 7)),
    },
    firstWeight: weights[0]?.kg ?? null,
    lastWeight: weights.at(-1)?.kg ?? null,
    weights: weights.slice(-14),
    lastLogDay: logged.at(-1)?.day ?? null,
  };
}

/* ------------------------------------------------------------ meals */

export type DietMeal = {
  id: string;
  slot: MealSlot;
  time: string;
  text: string;
  textHi: string | null;
};

/** Stored JSON comes back with its keys reordered, so compare fields, not text. */
const mealsKey = (ms: DietMeal[]) =>
  ms
    .map((m) => [m.id, m.slot, m.time, m.text, m.textHi ?? null].join("|"))
    .join("\n");

function readMeals(raw: unknown): DietMeal[] {
  return Array.isArray(raw) ? (raw as DietMeal[]) : [];
}

/** Hindi lines of a template, keyed to their English line, so an edited meal drops a stale translation. */
function hindiPairs(templateKey: string) {
  const t = dietTemplate(templateKey);
  const map = new Map<string, string>();
  for (const m of t?.meals ?? []) {
    map.set(m.vegHi, m.veg);
    if (m.nonveg && m.nonvegHi) map.set(m.nonvegHi, m.nonveg);
  }
  return map;
}

function cleanMeals(raw: unknown, templateKey: string): DietMeal[] {
  if (!Array.isArray(raw) || !raw.length)
    fail("VALIDATION_ERROR", "Add at least one meal.");
  if (raw.length > MAX_MEALS)
    fail("VALIDATION_ERROR", `Keep it to ${MAX_MEALS} meals.`);
  const pairs = hindiPairs(templateKey);
  const seen = new Set<string>();
  const meals = raw.map((r, i) => {
    const s = (r ?? {}) as Record<string, unknown>;
    const slot = mealSlot(String(s.slot ?? ""));
    if (!slot) fail("VALIDATION_ERROR", `Meal ${i + 1}: choose when it is.`);
    const time = String(s.time ?? slot.time);
    const [h, m] = time.split(":").map(Number);
    if (!/^\d{2}:\d{2}$/.test(time) || h! > 23 || m! > 59)
      fail("VALIDATION_ERROR", `Meal ${i + 1}: the time isn't right.`);
    const text = String(s.text ?? "")
      .trim()
      .slice(0, 300);
    if (!text) fail("VALIDATION_ERROR", `Meal ${i + 1}: say what to eat.`);
    let textHi =
      String(s.textHi ?? "")
        .trim()
        .slice(0, 400) || null;
    if (textHi && pairs.has(textHi) && pairs.get(textHi) !== text)
      textHi = null;
    let id = String(s.id ?? "")
      .replace(/[^a-z0-9_-]/gi, "")
      .slice(0, 24);
    if (!id || seen.has(id)) id = `${slot.key}-${i + 1}`;
    seen.add(id);
    return { id, slot: slot.key, time, text, textHi };
  });
  return meals.sort((a, b) => a.time.localeCompare(b.time));
}

function cleanTips(raw: unknown, kind: "avoid" | "enjoy"): string[] {
  if (raw == null) return [];
  if (!Array.isArray(raw))
    fail("VALIDATION_ERROR", "Choose foods from the list.");
  const keys = [...new Set(raw.map(String))];
  for (const k of keys)
    if (foodTip(k)?.kind !== kind)
      fail("VALIDATION_ERROR", "Choose foods from the list.");
  if (keys.length > MAX_TIPS)
    fail("VALIDATION_ERROR", `Keep each list to ${MAX_TIPS} foods.`);
  return keys;
}

function mealView(m: DietMeal, lang: "en" | "hi") {
  const slot = mealSlot(m.slot);
  return {
    id: m.id,
    slot: m.slot,
    slotLabel: (lang === "hi" ? slot?.labelHi : slot?.label) ?? m.slot,
    time: m.time,
    timeLabel: mealTimeLabel(m.time),
    text: (lang === "hi" && m.textHi) || m.text,
  };
}

export type DietMealView = ReturnType<typeof mealView>;

function tipLabels(keys: string[], lang: "en" | "hi") {
  return keys
    .map((k) => foodTip(k))
    .filter((t): t is NonNullable<typeof t> => !!t)
    .map((t) => ({ key: t.key, label: lang === "hi" ? t.labelHi : t.label }));
}

function foodTypeLabel(t: string, lang: "en" | "hi") {
  const f = FOOD_TYPES.find((x) => x.key === t);
  return (lang === "hi" ? f?.labelHi : f?.label) ?? t;
}

/* ------------------------------------------------------------ rows */

type PlanRow = {
  id: string;
  doctorUserId: string;
  patientUserId: string;
  familyMemberId: string | null;
  appointmentId: string | null;
  templateKey: string;
  title: string;
  titleHi: string | null;
  foodType: string;
  meals: unknown;
  avoid: string[];
  enjoy: string[];
  waterGlasses: number;
  weeks: number;
  startsOn: string;
  status: string;
  note: string | null;
  noteHi: string | null;
  sentAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type LogRow = DietLogLike & { planId: string; note: string | null };

async function memberNames(db: PrismaClient, ids: (string | null)[]) {
  const list = ids.filter((x): x is string => !!x);
  if (!list.length) return new Map<string, string | null>();
  const rows = await db.patientFamilyMember.findMany({
    where: { id: { in: list } },
    select: { id: true, fullName: true, relationship: true },
  });
  return new Map(
    rows.map((r) => [r.id, r.relationship === "SELF" ? null : r.fullName]),
  );
}

async function logsFor(db: PrismaClient, planIds: string[]) {
  if (!planIds.length) return new Map<string, LogRow[]>();
  const rows = (await db.dietPlanLog.findMany({
    where: { planId: { in: planIds } },
    orderBy: { day: "asc" },
    select: {
      planId: true,
      day: true,
      meals: true,
      plate: true,
      water: true,
      avoided: true,
      weightKg: true,
      note: true,
    },
  })) as LogRow[];
  const by = new Map<string, LogRow[]>();
  for (const r of rows) by.set(r.planId, [...(by.get(r.planId) ?? []), r]);
  return by;
}

/* ------------------------------------------------------------ doctor */

function doctorView(
  p: PlanRow,
  logs: LogRow[],
  patientName: string,
  forName: string | null,
  today: string,
) {
  const meals = readMeals(p.meals);
  const end = planEnd(p.startsOn, p.weeks);
  const progress = dietProgress(
    { ...p, mealIds: meals.map((m) => m.id) },
    logs,
    today,
  );
  const running =
    p.status === "active" && !!p.sentAt && today >= p.startsOn && today <= end;
  // Nothing logged for the last three days of a plan that has run that long.
  const quiet =
    running &&
    progress.elapsed >= 3 &&
    (!progress.lastLogDay || progress.lastLogDay < exAddDays(today, -2));
  const lastNote = [...logs].reverse().find((l) => l.note);
  return {
    id: p.id,
    appointmentId: p.appointmentId,
    templateKey: p.templateKey,
    title: p.title,
    titleHi: p.titleHi,
    foodType: p.foodType as FoodType,
    foodTypeLabel: foodTypeLabel(p.foodType, "en"),
    meals,
    mealViews: meals.map((m) => mealView(m, "en")),
    avoid: p.avoid,
    enjoy: p.enjoy,
    waterGlasses: p.waterGlasses,
    weeks: p.weeks,
    startsOn: p.startsOn,
    startsLabel: dayLabel(p.startsOn),
    endsOn: end,
    endsLabel: dayLabel(end),
    status: p.status,
    finished: p.status === "active" && today > end,
    note: p.note,
    noteHi: p.noteHi,
    sentAt: p.sentAt?.toISOString() ?? null,
    patientName,
    forName,
    progress,
    lastLogLabel: progress.lastLogDay ? dayLabel(progress.lastLogDay) : null,
    quiet,
    lastNote: lastNote
      ? {
          day: lastNote.day,
          dayLabel: dayLabel(lastNote.day),
          text: lastNote.note!,
        }
      : null,
  };
}

export type DietPlanDoctorView = ReturnType<typeof doctorView>;

async function doctorViews(db: PrismaClient, rows: PlanRow[], now: Date) {
  const users = await db.user.findMany({
    where: { id: { in: [...new Set(rows.map((r) => r.patientUserId))] } },
    select: { id: true, name: true },
  });
  const names = new Map(users.map((u) => [u.id, u.name]));
  const members = await memberNames(
    db,
    rows.map((r) => r.familyMemberId),
  );
  const logs = await logsFor(
    db,
    rows.map((r) => r.id),
  );
  const today = exIstDay(now);
  return rows.map((r) =>
    doctorView(
      r,
      logs.get(r.id) ?? [],
      names.get(r.patientUserId) ?? "Patient",
      r.familyMemberId ? (members.get(r.familyMemberId) ?? null) : null,
      today,
    ),
  );
}

const libraryView = () => ({
  slots: MEAL_SLOTS,
  foodTypes: FOOD_TYPES,
  tips: FOOD_TIPS,
  templates: DIET_TEMPLATES,
});

export type DietLibraryView = ReturnType<typeof libraryView>;

async function ownPlan(db: PrismaClient, doctorUserId: string, id: string) {
  const p = await db.dietPlan.findFirst({ where: { id, doctorUserId } });
  if (!p) fail("NOT_FOUND", "Diet plan not found.", 404);
  return p as PlanRow;
}

/** The doctor's diet plans (active ones and those that ended in the last 30 days; `appointmentId` narrows to one visit), plus the library. */
export async function doctorDiets(
  db: PrismaClient,
  doctorUserId: string,
  opts: { appointmentId?: string | null } = {},
  now = new Date(),
  take = 200,
) {
  let visit: { id: string; patientName: string; canPlan: boolean } | null =
    null;
  if (opts.appointmentId) {
    const a = await db.appointment.findFirst({
      where: { id: opts.appointmentId, doctor: { userId: doctorUserId } },
      select: {
        id: true,
        status: true,
        patient: { select: { name: true } },
        familyMember: { select: { fullName: true, relationship: true } },
      },
    });
    if (!a) fail("NOT_FOUND", "Appointment not found.", 404);
    visit = {
      id: a.id,
      patientName:
        a.familyMember && a.familyMember.relationship !== "SELF"
          ? a.familyMember.fullName
          : a.patient.name,
      canPlan: !CLOSED_VISITS.has(a.status),
    };
  }
  const recent = new Date(now.getTime() - 30 * DAY_MS);
  const rows = (await db.dietPlan.findMany({
    where: opts.appointmentId
      ? { doctorUserId, appointmentId: opts.appointmentId }
      : {
          doctorUserId,
          OR: [{ status: "active" }, { updatedAt: { gte: recent } }],
        },
    orderBy: { createdAt: "desc" },
    take,
  })) as PlanRow[];
  const plans = await doctorViews(db, rows, now);
  // Quiet plans first, then running ones, then the rest.
  const rank = (p: DietPlanDoctorView) =>
    p.quiet ? 0 : p.status === "active" && !p.finished ? 1 : 2;
  plans.sort((a, b) => rank(a) - rank(b));
  return { plans, visit, today: exIstDay(now), ...libraryView() };
}

type PlanInput = Record<string, unknown>;

function cleanInput(
  input: PlanInput,
  templateKey: string,
  today: string,
  prevStart?: string,
) {
  const title = String(input.title ?? "").trim();
  if (!title) fail("VALIDATION_ERROR", "Give the plan a name.");
  if (title.length > 120) fail("VALIDATION_ERROR", "The name is too long.");
  const startsOn = String(input.startsOn ?? "");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(startsOn) ||
    Number.isNaN(Date.parse(startsOn))
  )
    fail("VALIDATION_ERROR", "Choose the start date.");
  if (startsOn !== prevStart && startsOn < today)
    fail("VALIDATION_ERROR", "The start date can't be in the past.");
  if (daysBetween(today, startsOn) > 60)
    fail("VALIDATION_ERROR", "Start within the next two months.");
  const weeks = Math.round(Number(input.weeks));
  if (!Number.isFinite(weeks) || weeks < 1 || weeks > 26)
    fail("VALIDATION_ERROR", "A plan runs for 1 to 26 weeks.");
  const waterGlasses = Math.round(Number(input.waterGlasses ?? 8));
  if (!Number.isFinite(waterGlasses) || waterGlasses < 4 || waterGlasses > 16)
    fail("VALIDATION_ERROR", "Water is 4 to 16 glasses a day.");
  const foodType = String(input.foodType ?? "veg");
  if (!FOOD_TYPES.some((f) => f.key === foodType))
    fail("VALIDATION_ERROR", "Choose vegetarian, with eggs or non-vegetarian.");
  const tpl = dietTemplate(templateKey);
  const note =
    String(input.note ?? "")
      .trim()
      .slice(0, 1000) || null;
  let noteHi =
    String(input.noteHi ?? "")
      .trim()
      .slice(0, 1500) || null;
  if (tpl && note !== tpl.note && noteHi === tpl.noteHi) noteHi = null;
  let titleHi =
    String(input.titleHi ?? "")
      .trim()
      .slice(0, 160) || null;
  if (tpl && title !== tpl.title && titleHi === tpl.titleHi) titleHi = null;
  return {
    title,
    titleHi,
    startsOn,
    weeks,
    waterGlasses,
    foodType,
    meals: cleanMeals(input.meals, templateKey),
    avoid: cleanTips(input.avoid, "avoid"),
    enjoy: cleanTips(input.enjoy, "enjoy"),
    note,
    noteHi,
  };
}

async function noticeSent(
  db: PrismaClient,
  p: {
    id: string;
    patientUserId: string;
    title: string;
    startsOn: string;
    doctorUserId: string;
  },
  first: boolean,
) {
  const d = await db.doctorProfile.findUnique({
    where: { userId: p.doctorUserId },
    select: { displayName: true, user: { select: { name: true } } },
  });
  const who = d?.displayName || d?.user.name || "Your doctor";
  await notifyUser(db, {
    userId: p.patientUserId,
    kind: "health",
    title: first
      ? `${who} set a diet plan for you: ${p.title}`
      : `Your diet plan was updated: ${p.title}`,
    body: `Starts ${dayLabel(p.startsOn)}. Open it to see today's meals and the foods to keep away from.`,
    href: `/patient/diet#${p.id}`,
  });
}

/** Set a diet plan from a visit. `send: true` shows it to the patient now; otherwise it stays a draft. */
export async function createDietPlan(
  db: PrismaClient,
  doctorUserId: string,
  input: PlanInput,
  now = new Date(),
) {
  const appointmentId = String(input.appointmentId ?? "");
  const a = await db.appointment.findFirst({
    where: { id: appointmentId, doctor: { userId: doctorUserId } },
    select: {
      id: true,
      status: true,
      patientUserId: true,
      familyMemberId: true,
      doctorProfileId: true,
    },
  });
  if (!a) fail("NOT_FOUND", "Appointment not found.", 404);
  if (CLOSED_VISITS.has(a.status))
    fail("FORBIDDEN", "You can't set a diet plan from this visit.", 403);
  const templateKey = dietTemplate(String(input.templateKey ?? ""))
    ? String(input.templateKey)
    : "custom";
  const data = cleanInput(input, templateKey, exIstDay(now));
  const send = input.send === true;
  const p = await db.dietPlan.create({
    data: {
      ...data,
      templateKey,
      doctorProfileId: a.doctorProfileId,
      doctorUserId,
      patientUserId: a.patientUserId,
      familyMemberId: a.familyMemberId,
      appointmentId: a.id,
      sentAt: send ? now : null,
    },
  });
  if (send) await noticeSent(db, p, true);
  return { plan: (await doctorViews(db, [p as PlanRow], now))[0]! };
}

/** Edit an active plan. A sent plan's patient is told it changed. */
export async function updateDietPlan(
  db: PrismaClient,
  doctorUserId: string,
  id: string,
  input: PlanInput,
  now = new Date(),
) {
  const prev = await ownPlan(db, doctorUserId, id);
  if (prev.status !== "active") fail("CONFLICT", "This plan has ended.", 409);
  const data = cleanInput(
    input,
    prev.templateKey,
    exIstDay(now),
    prev.startsOn,
  );
  const send = input.send === true || !!prev.sentAt;
  const first = send && !prev.sentAt;
  const p = await db.dietPlan.update({
    where: { id },
    data: { ...data, sentAt: send ? (prev.sentAt ?? now) : null },
  });
  const changed =
    mealsKey(readMeals(prev.meals)) !== mealsKey(data.meals) ||
    prev.startsOn !== data.startsOn ||
    prev.weeks !== data.weeks ||
    prev.waterGlasses !== data.waterGlasses ||
    prev.foodType !== data.foodType ||
    prev.avoid.join() !== data.avoid.join() ||
    prev.enjoy.join() !== data.enjoy.join() ||
    prev.title !== data.title ||
    prev.note !== data.note;
  if (first) await noticeSent(db, p, true);
  else if (prev.sentAt && changed) await noticeSent(db, p, false);
  return { plan: (await doctorViews(db, [p as PlanRow], now))[0]! };
}

/** End a plan: `done` (finished well) or `stopped`. The patient is told when a sent plan ends. */
export async function setDietPlanStatus(
  db: PrismaClient,
  doctorUserId: string,
  id: string,
  input: { status?: unknown },
  now = new Date(),
) {
  const prev = await ownPlan(db, doctorUserId, id);
  const status = input.status;
  if (status !== "done" && status !== "stopped")
    fail("VALIDATION_ERROR", "Choose done or stopped.");
  if (prev.status !== "active")
    fail("CONFLICT", "This plan has already ended.", 409);
  const p = await db.dietPlan.update({ where: { id }, data: { status } });
  if (prev.sentAt)
    await notifyUser(db, {
      userId: prev.patientUserId,
      kind: "health",
      title:
        status === "done"
          ? `Well done: your ${prev.title} diet plan is complete`
          : `Your doctor stopped the ${prev.title} diet plan`,
      body:
        status === "done"
          ? "Keep the good habits going. Ask your doctor if you want a new plan."
          : "Your doctor will tell you what to eat next.",
      href: `/patient/diet#${prev.id}`,
    });
  return { plan: (await doctorViews(db, [p as PlanRow], now))[0]! };
}

/* ------------------------------------------------------------ patient */

async function patientPlan(db: PrismaClient, userId: string, id: string) {
  const p = await db.dietPlan.findFirst({
    where: { id, patientUserId: userId, sentAt: { not: null } },
  });
  if (!p) fail("NOT_FOUND", "Diet plan not found.", 404);
  return p as PlanRow;
}

/** The patient's sent diet plans: running ones with today's meals first, then those that ended in the last 60 days. */
export async function myDiet(
  db: PrismaClient,
  userId: string,
  lang: "en" | "hi" = "en",
  now = new Date(),
) {
  const today = exIstDay(now);
  const rows = (await db.dietPlan.findMany({
    where: {
      patientUserId: userId,
      sentAt: { not: null },
      OR: [
        { status: "active" },
        { updatedAt: { gte: new Date(now.getTime() - 60 * DAY_MS) } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 30,
  })) as PlanRow[];
  const docs = await db.doctorProfile.findMany({
    where: { userId: { in: [...new Set(rows.map((r) => r.doctorUserId))] } },
    select: {
      userId: true,
      displayName: true,
      user: { select: { name: true } },
    },
  });
  const docName = new Map(
    docs.map((d) => [d.userId, d.displayName || d.user.name]),
  );
  const members = await memberNames(
    db,
    rows.map((r) => r.familyMemberId),
  );
  const logs = await logsFor(
    db,
    rows.map((r) => r.id),
  );
  const view = (p: PlanRow) => {
    const meals = readMeals(p.meals);
    const mealIds = meals.map((m) => m.id);
    const plog = logs.get(p.id) ?? [];
    const end = planEnd(p.startsOn, p.weeks);
    const running = p.status === "active" && today <= end;
    const started = today >= p.startsOn;
    const todayLog = plog.find((l) => l.day === today);
    const progress = dietProgress({ ...p, mealIds }, plog, today);
    const week = Array.from({ length: 7 }, (_, i) => {
      const day = exAddDays(today, i - 6);
      const off = day < p.startsOn || day > end;
      return {
        day,
        label: weekday(day, lang),
        dateLabel: dayLabel(day),
        state: off
          ? ("off" as const)
          : dietDayState(
              plog.find((l) => l.day === day),
              mealIds,
              p.waterGlasses,
            ),
      };
    });
    return {
      id: p.id,
      title: (lang === "hi" && p.titleHi) || p.title,
      doctorName: docName.get(p.doctorUserId) ?? "Your doctor",
      forName: p.familyMemberId
        ? (members.get(p.familyMemberId) ?? null)
        : null,
      foodTypeLabel: foodTypeLabel(p.foodType, lang),
      startsOn: p.startsOn,
      startsLabel: dayLabel(p.startsOn),
      endsLabel: dayLabel(end),
      weeks: p.weeks,
      status: running
        ? "active"
        : p.status === "active"
          ? "finished"
          : p.status,
      running,
      started,
      dayNumber: started
        ? Math.min(daysBetween(p.startsOn, today) + 1, p.weeks * 7)
        : 0,
      progress,
      week,
      meals: meals.map((m) => mealView(m, lang)),
      avoid: tipLabels(p.avoid, lang),
      enjoy: tipLabels(p.enjoy, lang),
      waterGlasses: p.waterGlasses,
      /** Plan L3: finished with at least half its days logged. */
      certificate: earnsCertificate(
        p,
        plog
          .filter((l) => dietDayState(l, mealIds, p.waterGlasses) !== "none")
          .map((l) => l.day),
        today,
      ),
      today: {
        day: today,
        meals: (todayLog?.meals ?? []).filter((m) => mealIds.includes(m)),
        plate: todayLog?.plate ?? [],
        water: todayLog?.water ?? 0,
        avoided: todayLog?.avoided ?? null,
        weightKg: todayLog?.weightKg ?? null,
        note: todayLog?.note ?? null,
      },
      note: (lang === "hi" && p.noteHi) || p.note,
    };
  };
  const all = rows.map(view);
  return {
    lang,
    today,
    todayLabel: dayLabel(today),
    plate: PLATE_GROUPS.map((g) => ({
      key: g.key,
      label: lang === "hi" ? g.labelHi : g.label,
      hint: lang === "hi" ? g.hintHi : g.hint,
    })),
    active: all.filter((p) => p.running),
    past: all.filter((p) => !p.running),
  };
}

export type MyDietView = Awaited<ReturnType<typeof myDiet>>;
export type MyDietPlanView = MyDietView["active"][number];

/**
 * Today's log: tick or untick one meal (`mealId`, `done`), and/or set the
 * `plate` groups, `water` glasses (0 to 30), `avoided` (true, false or null),
 * `weightKg` (20 to 250, or null) and a short `note`. Only today (India time)
 * can be changed, while the plan runs.
 */
export async function logDietDay(
  db: PrismaClient,
  userId: string,
  id: string,
  input: Record<string, unknown>,
  now = new Date(),
) {
  const p = await patientPlan(db, userId, id);
  const today = exIstDay(now);
  if (p.status !== "active" || today > planEnd(p.startsOn, p.weeks))
    fail("CONFLICT", "This plan has ended.", 409);
  if (today < p.startsOn)
    fail("CONFLICT", `This plan starts on ${dayLabel(p.startsOn)}.`, 409);
  const meals = readMeals(p.meals);
  const mealIds = meals.map((m) => m.id);
  const prev = await db.dietPlanLog.findUnique({
    where: { planId_day: { planId: id, day: today } },
  });
  const ate = new Set(prev?.meals ?? []);
  if (input.mealId !== undefined) {
    const mealId = String(input.mealId);
    if (!mealIds.includes(mealId))
      fail("VALIDATION_ERROR", "That meal isn't in this plan.");
    if (input.done === false) ate.delete(mealId);
    else ate.add(mealId);
  }
  const data: {
    meals: string[];
    plate?: string[];
    water?: number;
    avoided?: boolean | null;
    weightKg?: number | null;
    note?: string | null;
  } = { meals: [...ate] };
  if (input.plate !== undefined) {
    if (!Array.isArray(input.plate))
      fail("VALIDATION_ERROR", "Choose what was on the plate.");
    const plate = [...new Set(input.plate.map(String))];
    if (plate.some((g) => !PLATE_KEYS.has(g)))
      fail("VALIDATION_ERROR", "Choose what was on the plate.");
    data.plate = plate;
  }
  if (input.water !== undefined) {
    const n = Math.round(Number(input.water));
    if (!Number.isFinite(n) || n < 0 || n > 30)
      fail("VALIDATION_ERROR", "Water is 0 to 30 glasses.");
    data.water = n;
  }
  if (input.avoided !== undefined) {
    if (input.avoided !== null && typeof input.avoided !== "boolean")
      fail("VALIDATION_ERROR", "Answer yes or no.");
    data.avoided = input.avoided as boolean | null;
  }
  if (input.weightKg !== undefined) {
    if (input.weightKg === null || input.weightKg === "") data.weightKg = null;
    else {
      const kg = Math.round(Number(input.weightKg) * 10) / 10;
      if (!Number.isFinite(kg) || kg < 20 || kg > 250)
        fail("VALIDATION_ERROR", "Weight is 20 to 250 kg.");
      data.weightKg = kg;
    }
  }
  if (input.note !== undefined)
    data.note =
      String(input.note ?? "")
        .trim()
        .slice(0, 300) || null;
  const saved = await db.dietPlanLog.upsert({
    where: { planId_day: { planId: id, day: today } },
    create: { planId: id, day: today, ...data },
    update: data,
  });
  const todayMeals = saved.meals.filter((m) => mealIds.includes(m));
  return {
    today: {
      day: today,
      meals: todayMeals,
      plate: saved.plate,
      water: saved.water,
      avoided: saved.avoided,
      weightKg: saved.weightKg,
      note: saved.note,
    },
    state: dietDayState(saved, mealIds, p.waterGlasses),
    allMeals: todayMeals.length >= mealIds.length,
    balanced: plateBalanced(saved.plate),
  };
}
