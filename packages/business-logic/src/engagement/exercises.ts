import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { utcToIstParts } from "../appointments/time";
import { notifyUser } from "./inbox";
import {
  EXERCISES,
  EXERCISE_AREAS,
  EXERCISE_TEMPLATES,
  exerciseByKey,
  exerciseTemplate,
  type ExerciseArea,
  type ExerciseFocus,
  type ExercisePose,
} from "./exercise-library";

/**
 * Plan L1: home exercise plans. The doctor sets exercises from a visit,
 * starting from a template and changing every dose; the patient sees the plan
 * once it is sent, ticks off today's exercises, scores pain and can flag an
 * exercise that hurt. High or rising pain, or a flagged exercise, alerts the
 * doctor once a day.
 */

const CLOSED_VISITS = new Set(["CANCELLED", "EXPIRED", "NO_SHOW", "HELD"]);
const MAX_ITEMS = 12;
const DAY_MS = 86_400_000;

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

const pad = (n: number) => String(n).padStart(2, "0");

/* ------------------------------------------------------------- pure */

/** Pure: the India-time calendar date of an instant, as yyyy-mm-dd. */
export function exIstDay(d: Date): string {
  const p = utcToIstParts(d);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Pure: a yyyy-mm-dd date moved by `n` days. */
export function exAddDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + n)).toISOString().slice(0, 10);
}

/** Pure: whole days from `a` to `b` (both yyyy-mm-dd). */
export function daysBetween(a: string, b: string): number {
  const t = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y!, m! - 1, d!);
  };
  return Math.round((t(b) - t(a)) / DAY_MS);
}

/** Pure: yyyy-mm-dd as dd/mm/yyyy. */
export function dayLabel(day: string): string {
  const [y, m, d] = day.split("-");
  return `${d}/${m}/${y}`;
}

const WEEKDAY = {
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  hi: ["रवि", "सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"],
};

function weekday(day: string, lang: "en" | "hi") {
  const [y, m, d] = day.split("-").map(Number);
  return WEEKDAY[lang][new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay()]!;
}

/** Pure: last day of a plan. */
export function planEnd(startsOn: string, weeks: number): string {
  return exAddDays(startsOn, weeks * 7 - 1);
}

/** Pure: the plan's real last day: its planned end, or the day it was stopped or marked complete. */
export function effectiveEnd(p: {
  startsOn: string;
  weeks: number;
  status: string;
  updatedAt: Date;
}): string {
  const end = planEnd(p.startsOn, p.weeks);
  if (p.status === "active") return end;
  const at = exIstDay(p.updatedAt);
  return at < end ? (at < p.startsOn ? p.startsOn : at) : end;
}

/** Pure: the last day that counts for a certificate (an early "complete" ends it sooner). */
export function certificateEnd(p: {
  startsOn: string;
  weeks: number;
  status: string;
  updatedAt: Date;
}): string {
  return p.status === "done" ? effectiveEnd(p) : planEnd(p.startsOn, p.weeks);
}

/**
 * Pure: a plan earns a certificate once it is over (ended or marked complete,
 * not stopped) and the patient logged at least half of its days.
 */
export function earnsCertificate(
  p: {
    startsOn: string;
    weeks: number;
    status: string;
    updatedAt: Date;
  },
  loggedDays: string[],
  today: string,
): boolean {
  if (p.status === "stopped") return false;
  const end = certificateEnd(p);
  const over = p.status === "done" || today > end;
  if (!over) return false;
  const span = daysBetween(p.startsOn, end) + 1;
  const n = new Set(loggedDays.filter((d) => d >= p.startsOn && d <= end)).size;
  return span >= 7 && n * 2 >= span;
}

/** Pure: "10 × 2 sets, hold 5 s, twice a day". */
export function doseLabel(
  it: { reps: number; sets: number; holdSec: number; perDay: number },
  lang: "en" | "hi" = "en",
): string {
  const per =
    lang === "hi"
      ? it.perDay === 1
        ? "दिन में एक बार"
        : `दिन में ${it.perDay} बार`
      : it.perDay === 1
        ? "once a day"
        : it.perDay === 2
          ? "twice a day"
          : `${it.perDay} times a day`;
  const parts: string[] = [];
  if (lang === "hi") {
    parts.push(`${it.reps} बार`);
    if (it.sets > 1) parts.push(`${it.sets} सेट`);
    if (it.holdSec) parts.push(`${it.holdSec} सेकंड रोकें`);
  } else {
    parts.push(
      it.sets > 1 ? `${it.reps} × ${it.sets} sets` : `${it.reps} times`,
    );
    if (it.holdSec) parts.push(`hold ${it.holdSec} s`);
  }
  parts.push(per);
  return parts.join(", ");
}

type LogLike = {
  day: string;
  done: string[];
  pain: number | null;
  hurt: boolean;
};

/** Pure: a day counts as done when every exercise is ticked, partly when some are. */
export function dayState(
  log: LogLike | undefined,
  itemCount: number,
): "full" | "partly" | "none" {
  if (!log || !log.done.length) return "none";
  return log.done.length >= itemCount ? "full" : "partly";
}

/**
 * Pure: why the doctor should look, or null. Pain 7 or more, pain 3 or more
 * above the first three scores, or an exercise flagged as hurting.
 */
export function painAlert(
  today: LogLike,
  earlier: LogLike[],
): "high" | "rising" | "hurt" | null {
  if (today.hurt) return "hurt";
  if (today.pain == null) return null;
  if (today.pain >= 7) return "high";
  const base = earlier
    .filter((l) => l.pain != null && l.day < today.day)
    .sort((a, b) => a.day.localeCompare(b.day))
    .slice(0, 3)
    .map((l) => l.pain!);
  if (base.length) {
    const avg = base.reduce((s, n) => s + n, 0) / base.length;
    if (today.pain >= avg + 3) return "rising";
  }
  return null;
}

/** Pure: how a plan is going up to `today`. */
export function planProgress(
  p: {
    startsOn: string;
    weeks: number;
    daysPerWeek: number;
    itemCount: number;
  },
  logs: LogLike[],
  today: string,
) {
  const end = planEnd(p.startsOn, p.weeks);
  const last = today < end ? today : end;
  const elapsed = today < p.startsOn ? 0 : daysBetween(p.startsOn, last) + 1;
  const inWindow = logs.filter((l) => l.day >= p.startsOn && l.day <= end);
  const full = inWindow.filter(
    (l) => dayState(l, p.itemCount) === "full",
  ).length;
  const partly = inWindow.filter(
    (l) => dayState(l, p.itemCount) === "partly",
  ).length;
  const target = Math.round((elapsed * p.daysPerWeek) / 7);
  const weekIndex = elapsed ? Math.floor((elapsed - 1) / 7) : 0;
  const weekStart = exAddDays(p.startsOn, weekIndex * 7);
  const weekDone = inWindow.filter(
    (l) =>
      l.day >= weekStart &&
      l.day <= exAddDays(weekStart, 6) &&
      dayState(l, p.itemCount) !== "none",
  ).length;
  const pains = inWindow
    .filter((l) => l.pain != null)
    .sort((a, b) => a.day.localeCompare(b.day));
  return {
    elapsed,
    totalDays: p.weeks * 7,
    full,
    partly,
    target,
    week: {
      index: weekIndex + 1,
      of: p.weeks,
      done: weekDone,
      target: p.daysPerWeek,
    },
    firstPain: pains[0]?.pain ?? null,
    lastPain: pains.at(-1)?.pain ?? null,
    lastPainDay: pains.at(-1)?.day ?? null,
    pains: pains.slice(-14).map((l) => ({ day: l.day, pain: l.pain! })),
  };
}

/* ------------------------------------------------------------ items */

export type ExerciseItem = {
  id: string;
  key: string;
  reps: number;
  sets: number;
  holdSec: number;
  perDay: number;
  note: string | null;
};

/** Stored JSON comes back with its keys reordered, so compare fields, not text. */
const itemsKey = (xs: ExerciseItem[]) =>
  xs
    .map((x) =>
      [x.id, x.key, x.reps, x.sets, x.holdSec, x.perDay, x.note ?? ""].join(
        "|",
      ),
    )
    .join("\n");

function readItems(raw: unknown): ExerciseItem[] {
  return Array.isArray(raw) ? (raw as ExerciseItem[]) : [];
}

function intIn(v: unknown, lo: number, hi: number, label: string, i: number) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n) || n < lo || n > hi)
    fail(
      "VALIDATION_ERROR",
      `Exercise ${i + 1}: ${label} must be ${lo} to ${hi}.`,
    );
  return n;
}

function cleanItems(raw: unknown): ExerciseItem[] {
  if (!Array.isArray(raw) || !raw.length)
    fail("VALIDATION_ERROR", "Add at least one exercise.");
  if (raw.length > MAX_ITEMS)
    fail("VALIDATION_ERROR", `Keep it to ${MAX_ITEMS} exercises.`);
  const seen = new Set<string>();
  return raw.map((r, i) => {
    const s = (r ?? {}) as Record<string, unknown>;
    const ex = exerciseByKey(String(s.key ?? ""));
    if (!ex)
      fail("VALIDATION_ERROR", `Exercise ${i + 1} is not in the library.`);
    let id = String(s.id ?? "")
      .replace(/[^a-z0-9_-]/gi, "")
      .slice(0, 24);
    if (!id || seen.has(id)) id = `${ex.key}-${i + 1}`;
    seen.add(id);
    const note =
      String(s.note ?? "")
        .trim()
        .slice(0, 200) || null;
    return {
      id,
      key: ex.key,
      reps: intIn(s.reps ?? ex.reps, 1, 50, "times", i),
      sets: intIn(s.sets ?? ex.sets, 1, 5, "sets", i),
      holdSec: intIn(s.holdSec ?? ex.holdSec, 0, 120, "hold", i),
      perDay: intIn(s.perDay ?? ex.perDay, 1, 6, "times a day", i),
      note,
    };
  });
}

function itemView(it: ExerciseItem, lang: "en" | "hi") {
  const ex = exerciseByKey(it.key);
  const area = EXERCISE_AREAS.find((a) => a.key === ex?.area);
  return {
    id: it.id,
    key: it.key,
    title: (lang === "hi" ? ex?.titleHi : ex?.title) ?? it.key,
    area: (ex?.area ?? "knee") as ExerciseArea,
    areaLabel: (lang === "hi" ? area?.labelHi : area?.label) ?? "",
    pose: (ex?.pose ?? "stand") as ExercisePose,
    focus: (ex?.focus ?? "knee") as ExerciseFocus,
    steps: (lang === "hi" ? ex?.stepsHi : ex?.steps) ?? [],
    caution: (lang === "hi" ? ex?.cautionHi : ex?.caution) ?? null,
    reps: it.reps,
    sets: it.sets,
    holdSec: it.holdSec,
    perDay: it.perDay,
    dose: doseLabel(it, lang),
    note: it.note,
  };
}

export type ExerciseItemView = ReturnType<typeof itemView>;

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
  items: unknown;
  daysPerWeek: number;
  weeks: number;
  startsOn: string;
  status: string;
  note: string | null;
  noteHi: string | null;
  sentAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type LogRow = LogLike & {
  planId: string;
  hurtItem: string | null;
  note: string | null;
};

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
  const rows = (await db.exercisePlanLog.findMany({
    where: { planId: { in: planIds } },
    orderBy: { day: "asc" },
    select: {
      planId: true,
      day: true,
      done: true,
      pain: true,
      hurt: true,
      hurtItem: true,
      note: true,
    },
  })) as LogRow[];
  const by = new Map<string, LogRow[]>();
  for (const r of rows) by.set(r.planId, [...(by.get(r.planId) ?? []), r]);
  return by;
}

const ALERT_LABEL = {
  high: "Pain 7 or more",
  rising: "Pain rising",
  hurt: "An exercise hurt",
} as const;

/* ------------------------------------------------------------ doctor */

function doctorView(
  p: PlanRow,
  logs: LogRow[],
  patientName: string,
  forName: string | null,
  today: string,
) {
  const items = readItems(p.items);
  const end = planEnd(p.startsOn, p.weeks);
  const progress = planProgress({ ...p, itemCount: items.length }, logs, today);
  const recent = logs.filter((l) => l.day >= exAddDays(today, -6));
  const alertLog = [...recent]
    .reverse()
    .find((l) => painAlert(l, logs) != null);
  const alert = alertLog ? painAlert(alertLog, logs) : null;
  const hurtItem = alertLog?.hurtItem
    ? items.find((i) => i.id === alertLog.hurtItem)
    : undefined;
  const hurtName = hurtItem ? itemView(hurtItem, "en").title : null;
  return {
    id: p.id,
    appointmentId: p.appointmentId,
    templateKey: p.templateKey,
    title: p.title,
    titleHi: p.titleHi,
    items,
    itemViews: items.map((i) => itemView(i, "en")),
    daysPerWeek: p.daysPerWeek,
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
    lastLogDay: logs.at(-1)?.day ?? null,
    lastLogLabel: logs.at(-1) ? dayLabel(logs.at(-1)!.day) : null,
    alert: alert
      ? {
          kind: alert,
          label: ALERT_LABEL[alert],
          day: alertLog!.day,
          dayLabel: dayLabel(alertLog!.day),
          pain: alertLog!.pain,
          exercise: hurtName,
          note: alertLog!.note,
        }
      : null,
  };
}

export type ExercisePlanDoctorView = ReturnType<typeof doctorView>;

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
  areas: EXERCISE_AREAS,
  exercises: EXERCISES.map((e) => ({
    key: e.key,
    area: e.area,
    pose: e.pose,
    focus: e.focus,
    title: e.title,
    titleHi: e.titleHi,
    steps: e.steps,
    reps: e.reps,
    sets: e.sets,
    holdSec: e.holdSec,
    perDay: e.perDay,
    caution: e.caution ?? null,
  })),
  templates: EXERCISE_TEMPLATES,
});

export type ExerciseLibraryView = ReturnType<typeof libraryView>;

async function ownPlan(db: PrismaClient, doctorUserId: string, id: string) {
  const p = await db.exercisePlan.findFirst({ where: { id, doctorUserId } });
  if (!p) fail("NOT_FOUND", "Exercise plan not found.", 404);
  return p as PlanRow;
}

/** The doctor's exercise plans (active ones and those that ended in the last 30 days; `appointmentId` narrows to one visit), plus the library. */
export async function doctorExercises(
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
  const rows = (await db.exercisePlan.findMany({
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
  // Alerts first, then active plans, then the rest.
  const rank = (p: ExercisePlanDoctorView) =>
    p.alert && p.status === "active"
      ? 0
      : p.status === "active" && !p.finished
        ? 1
        : 2;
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
  const daysPerWeek = Math.round(Number(input.daysPerWeek));
  if (!Number.isFinite(daysPerWeek) || daysPerWeek < 1 || daysPerWeek > 7)
    fail("VALIDATION_ERROR", "Choose 1 to 7 days a week.");
  const tpl = exerciseTemplate(templateKey);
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
    daysPerWeek,
    items: cleanItems(input.items),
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
      ? `${who} set home exercises for you: ${p.title}`
      : `Your exercise plan was updated: ${p.title}`,
    body: `Starts ${dayLabel(p.startsOn)}. Open it to see today's exercises and how to do them.`,
    href: `/patient/exercises#${p.id}`,
  });
}

/** Set an exercise plan from a visit. `send: true` shows it to the patient now; otherwise it stays a draft. */
export async function createExercisePlan(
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
    fail("FORBIDDEN", "You can't set exercises from this visit.", 403);
  const templateKey = exerciseTemplate(String(input.templateKey ?? ""))
    ? String(input.templateKey)
    : "custom";
  const data = cleanInput(input, templateKey, exIstDay(now));
  const send = input.send === true;
  const p = await db.exercisePlan.create({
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

/** Edit an active plan. A sent plan's patient is told it changed. Ticks for removed exercises are kept in the log but no longer count. */
export async function updateExercisePlan(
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
  const p = await db.exercisePlan.update({
    where: { id },
    data: { ...data, sentAt: send ? (prev.sentAt ?? now) : null },
  });
  const changed =
    itemsKey(readItems(prev.items)) !== itemsKey(data.items) ||
    prev.startsOn !== data.startsOn ||
    prev.weeks !== data.weeks ||
    prev.daysPerWeek !== data.daysPerWeek ||
    prev.title !== data.title ||
    prev.note !== data.note;
  if (first) await noticeSent(db, p, true);
  else if (prev.sentAt && changed) await noticeSent(db, p, false);
  return { plan: (await doctorViews(db, [p as PlanRow], now))[0]! };
}

/** End a plan: `done` (finished well) or `stopped`. The patient is told when a sent plan stops. */
export async function setExercisePlanStatus(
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
  const p = await db.exercisePlan.update({ where: { id }, data: { status } });
  if (prev.sentAt)
    await notifyUser(db, {
      userId: prev.patientUserId,
      kind: "health",
      title:
        status === "done"
          ? `Well done: your ${prev.title} exercises are complete`
          : `Your doctor stopped the ${prev.title} exercises`,
      body:
        status === "done"
          ? "Keep moving every day. Ask your doctor if you want to carry on with any of them."
          : "Please stop these exercises. Your doctor will tell you what to do next.",
      href: `/patient/exercises#${prev.id}`,
    });
  return { plan: (await doctorViews(db, [p as PlanRow], now))[0]! };
}

/* ------------------------------------------------------------ patient */

async function patientPlan(db: PrismaClient, userId: string, id: string) {
  const p = await db.exercisePlan.findFirst({
    where: { id, patientUserId: userId, sentAt: { not: null } },
  });
  if (!p) fail("NOT_FOUND", "Exercise plan not found.", 404);
  return p as PlanRow;
}

/** The patient's sent exercise plans: running ones with today's list first, then those that ended in the last 60 days. */
export async function myExercises(
  db: PrismaClient,
  userId: string,
  lang: "en" | "hi" = "en",
  now = new Date(),
) {
  const today = exIstDay(now);
  const rows = (await db.exercisePlan.findMany({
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
    const items = readItems(p.items);
    const plog = logs.get(p.id) ?? [];
    const end = planEnd(p.startsOn, p.weeks);
    const running = p.status === "active" && today <= end;
    const started = today >= p.startsOn;
    const todayLog = plog.find((l) => l.day === today);
    const progress = planProgress(
      { ...p, itemCount: items.length },
      plog,
      today,
    );
    const week = Array.from({ length: 7 }, (_, i) => {
      const day = exAddDays(today, i - 6);
      const before = day < p.startsOn || day > end;
      return {
        day,
        label: weekday(day, lang),
        dateLabel: dayLabel(day),
        state: before
          ? ("off" as const)
          : dayState(
              plog.find((l) => l.day === day),
              items.length,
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
      startsOn: p.startsOn,
      startsLabel: dayLabel(p.startsOn),
      endsLabel: dayLabel(end),
      daysPerWeek: p.daysPerWeek,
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
      items: items.map((i) => itemView(i, lang)),
      /** Plan L3: finished with at least half its days logged. */
      certificate: earnsCertificate(
        p,
        plog.filter((l) => l.done.length).map((l) => l.day),
        today,
      ),
      today: {
        day: today,
        done: (todayLog?.done ?? []).filter((d) =>
          items.some((i) => i.id === d),
        ),
        pain: todayLog?.pain ?? null,
        hurt: todayLog?.hurt ?? false,
        hurtItem: todayLog?.hurtItem ?? null,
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
    active: all.filter((p) => p.running),
    past: all.filter((p) => !p.running),
  };
}

export type MyExercisesView = Awaited<ReturnType<typeof myExercises>>;
export type MyExercisePlanView = MyExercisesView["active"][number];

async function claim(db: PrismaClient, userId: string, key: string) {
  const r = await db.patientMoment.createMany({
    data: [{ userId, key, notifiedAt: new Date() }],
    skipDuplicates: true,
  });
  return r.count > 0;
}

/**
 * Today's log: tick or untick one exercise (`itemId`, `done`), and/or set
 * `pain` (0 to 10), `hurt` with `hurtItem`, and a short `note`. Only today
 * (India time) can be changed, while the plan runs.
 */
export async function logExerciseDay(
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
  const items = readItems(p.items);
  const prev = await db.exercisePlanLog.findUnique({
    where: { planId_day: { planId: id, day: today } },
  });
  const done = new Set(prev?.done ?? []);
  if (input.itemId !== undefined) {
    const itemId = String(input.itemId);
    if (!items.some((i) => i.id === itemId))
      fail("VALIDATION_ERROR", "That exercise isn't in this plan.");
    if (input.done === false) done.delete(itemId);
    else done.add(itemId);
  }
  const data: {
    done: string[];
    pain?: number | null;
    hurt?: boolean;
    hurtItem?: string | null;
    note?: string | null;
  } = { done: [...done] };
  if (input.pain !== undefined) {
    if (input.pain === null) data.pain = null;
    else {
      const n = Math.round(Number(input.pain));
      if (!Number.isFinite(n) || n < 0 || n > 10)
        fail("VALIDATION_ERROR", "Pain is a number from 0 to 10.");
      data.pain = n;
    }
  }
  if (input.hurt !== undefined) {
    data.hurt = input.hurt === true;
    const hi = String(input.hurtItem ?? "");
    data.hurtItem = data.hurt && items.some((i) => i.id === hi) ? hi : null;
  }
  if (input.note !== undefined)
    data.note =
      String(input.note ?? "")
        .trim()
        .slice(0, 300) || null;
  const saved = await db.exercisePlanLog.upsert({
    where: { planId_day: { planId: id, day: today } },
    create: { planId: id, day: today, ...data },
    update: data,
  });
  const all = (await db.exercisePlanLog.findMany({
    where: { planId: id },
    select: { day: true, done: true, pain: true, hurt: true },
  })) as LogLike[];
  const alert = painAlert(saved, all);
  if (alert && (await claim(db, userId, `ex:${id}:alert:${today}`))) {
    const member = p.familyMemberId
      ? await db.patientFamilyMember.findUnique({
          where: { id: p.familyMemberId },
          select: { fullName: true, relationship: true },
        })
      : null;
    const patient = await db.user.findUnique({
      where: { id: userId },
      select: { name: true },
    });
    const who =
      member && member.relationship !== "SELF"
        ? member.fullName
        : (patient?.name ?? "A patient");
    const hurtTitle = saved.hurtItem
      ? itemView(
          items.find((i) => i.id === saved.hurtItem)!,
          "en",
        ).title
      : null;
    await notifyUser(db, {
      userId: p.doctorUserId,
      kind: "health",
      title: `${ALERT_LABEL[alert]}: ${who}, ${p.title} exercises`,
      body: [
        saved.pain != null ? `Pain ${saved.pain}/10 today.` : null,
        hurtTitle ? `"${hurtTitle}" hurt.` : null,
        saved.note ? `"${saved.note}"` : null,
      ]
        .filter(Boolean)
        .join(" "),
      href: `/doctor/exercises#${p.id}`,
    });
  }
  return {
    today: {
      day: today,
      done: saved.done.filter((d) => items.some((i) => i.id === d)),
      pain: saved.pain,
      hurt: saved.hurt,
      hurtItem: saved.hurtItem,
      note: saved.note,
    },
    allDone: items.every((i) => saved.done.includes(i.id)),
    alerted: !!alert,
  };
}
