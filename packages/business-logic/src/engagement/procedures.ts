import type { PrismaClient } from "@docbook/database";
import type { RecoveryNote as RecoveryNoteT } from "./procedure-library";
import { AuthorizationError } from "../authz/permissions";
import { istWallToUtc, utcToIstParts } from "../appointments/time";
import { notifyUser } from "./inbox";
import {
  PROCEDURE_LIBRARY,
  procedureTemplate,
  type ProcedureStep,
  type ProcedureStepKind,
} from "./procedure-library";
import {
  checkinsFor,
  clinicPhone,
  cleanRecovery,
  doctorRecovery,
  recoveryView,
} from "./procedure-recovery";

/**
 * Plan J1: getting a patient ready for a procedure. The doctor plans it from a
 * visit, starting from a library entry and editing every word; the patient
 * sees it only once the doctor sends it, ticks off the preparation steps,
 * gets timed reminders ("stop eating from 10:00 pm") and confirms they have
 * read the information sheet.
 */

const STEP_KINDS: ProcedureStepKind[] = [
  "food",
  "drink",
  "medicine",
  "bring",
  "companion",
  "other",
];
const CLOSED_VISITS = new Set(["CANCELLED", "EXPIRED", "NO_SHOW", "HELD"]);
const MAX_STEPS = 20;
const HOUR = 3_600_000;

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Pure: "10:00 pm, 25/12/2026" in IST. */
export function istLabel(d: Date): string {
  const p = utcToIstParts(d);
  const h = p.hour % 12 || 12;
  return `${h}:${pad(p.minute)} ${p.hour < 12 ? "am" : "pm"}, ${pad(p.day)}/${pad(p.month)}/${p.year}`;
}

/** Pure: when a step applies from, or null for "on the day" steps. */
export function stepTime(scheduledAt: Date, hoursBefore: number): Date | null {
  return hoursBefore > 0
    ? new Date(scheduledAt.getTime() - hoursBefore * HOUR)
    : null;
}

/**
 * Pure: when to remind about a step. An hour before it applies, but never in
 * the night (10 pm to 7 am IST): those move to 9 pm the evening before.
 */
export function reminderTime(at: Date): Date {
  const r = new Date(at.getTime() - HOUR);
  const p = utcToIstParts(r);
  const mins = p.hour * 60 + p.minute;
  if (mins >= 22 * 60) return istWallToUtc(p.year, p.month, p.day, 21 * 60);
  if (mins < 7 * 60) {
    const prev = new Date(Date.UTC(p.year, p.month - 1, p.day - 1));
    return istWallToUtc(
      prev.getUTCFullYear(),
      prev.getUTCMonth() + 1,
      prev.getUTCDate(),
      21 * 60,
    );
  }
  return r;
}

/** Pure: 6 pm IST the day before the procedure. */
export function eveReminderTime(scheduledAt: Date): Date {
  const p = utcToIstParts(scheduledAt);
  const prev = new Date(Date.UTC(p.year, p.month - 1, p.day - 1));
  return istWallToUtc(
    prev.getUTCFullYear(),
    prev.getUTCMonth() + 1,
    prev.getUTCDate(),
    18 * 60,
  );
}

function readSteps(raw: unknown): ProcedureStep[] {
  return Array.isArray(raw) ? (raw as ProcedureStep[]) : [];
}

/** Validate and tidy the doctor's steps. Hindi text that still matches the library while the English was changed is dropped, so the two never disagree. */
function cleanSteps(raw: unknown, templateKey: string): ProcedureStep[] {
  if (!Array.isArray(raw)) fail("VALIDATION_ERROR", "Add the preparation steps.");
  if (raw.length > MAX_STEPS)
    fail("VALIDATION_ERROR", `Keep it to ${MAX_STEPS} steps.`);
  const lib = new Map(
    (procedureTemplate(templateKey)?.steps ?? []).map((s) => [s.id, s]),
  );
  const seen = new Set<string>();
  return raw.map((r, i) => {
    const s = (r ?? {}) as Record<string, unknown>;
    const text = String(s.text ?? "").trim();
    if (!text) fail("VALIDATION_ERROR", `Step ${i + 1} is empty.`);
    if (text.length > 300)
      fail("VALIDATION_ERROR", `Step ${i + 1} is too long.`);
    const kind = STEP_KINDS.includes(s.kind as ProcedureStepKind)
      ? (s.kind as ProcedureStepKind)
      : "other";
    const hoursBefore = Math.round(Number(s.hoursBefore ?? 0));
    if (!Number.isFinite(hoursBefore) || hoursBefore < 0 || hoursBefore > 72)
      fail("VALIDATION_ERROR", `Step ${i + 1}: hours before must be 0 to 72.`);
    let id = String(s.id ?? "").replace(/[^a-z0-9_-]/gi, "").slice(0, 20);
    if (!id || seen.has(id)) id = `s${i + 1}${seen.has(`s${i + 1}`) ? "x" : ""}`;
    seen.add(id);
    let textHi = String(s.textHi ?? "").trim() || null;
    const base = lib.get(id);
    if (base && text !== base.text && textHi === (base.textHi ?? null))
      textHi = null;
    return {
      id,
      kind,
      text,
      textHi: textHi && textHi.length <= 400 ? textHi : null,
      hoursBefore,
      remind: hoursBefore > 0 && s.remind !== false,
    };
  });
}

type PlanRow = {
  id: string;
  doctorUserId: string;
  patientUserId: string;
  familyMemberId: string | null;
  appointmentId: string | null;
  templateKey: string;
  title: string;
  titleHi: string | null;
  scheduledAt: Date;
  place: string | null;
  costMin: number | null;
  costMax: number | null;
  status: string;
  steps: unknown;
  checked: string[];
  infoEn: string;
  infoHi: string | null;
  sentAt: Date | null;
  acknowledgedAt: Date | null;
  recoveryDays: number;
  reviewAfterDays: number | null;
  reviewKind: string | null;
  expect: unknown;
  createdAt: Date;
};

async function doctorName(db: PrismaClient, doctorUserId: string) {
  const d = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: { displayName: true, user: { select: { name: true } } },
  });
  return d?.displayName || d?.user.name || "Your doctor";
}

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

function costView(p: { costMin: number | null; costMax: number | null }) {
  if (p.costMin == null && p.costMax == null) return null;
  const f = (n: number) => `₹${n.toLocaleString("en-IN")}`;
  if (p.costMin != null && p.costMax != null && p.costMax !== p.costMin)
    return `${f(p.costMin)} to ${f(p.costMax)}`;
  return f((p.costMin ?? p.costMax)!);
}

function stepViews(p: PlanRow, lang: "en" | "hi") {
  return readSteps(p.steps).map((s) => {
    const at = stepTime(p.scheduledAt, s.hoursBefore);
    return {
      id: s.id,
      kind: s.kind,
      text: (lang === "hi" && s.textHi) || s.text,
      hoursBefore: s.hoursBefore,
      remind: s.remind,
      at: at?.toISOString() ?? null,
      atLabel: at ? istLabel(at) : null,
      done: p.checked.includes(s.id),
    };
  });
}

/* ------------------------------------------------------------ doctor */

async function ownPlan(db: PrismaClient, doctorUserId: string, id: string) {
  const p = await db.procedurePlan.findFirst({
    where: { id, doctorUserId },
  });
  if (!p) fail("NOT_FOUND", "Procedure plan not found.", 404);
  return p as PlanRow;
}

function doctorView(
  p: PlanRow,
  patientName: string,
  forName: string | null,
  checkins: Awaited<ReturnType<typeof checkinsFor>>,
  now: Date,
) {
  const steps = readSteps(p.steps);
  return {
    id: p.id,
    appointmentId: p.appointmentId,
    templateKey: p.templateKey,
    title: p.title,
    titleHi: p.titleHi,
    scheduledAt: p.scheduledAt.toISOString(),
    whenLabel: istLabel(p.scheduledAt),
    place: p.place,
    costMin: p.costMin,
    costMax: p.costMax,
    cost: costView(p),
    status: p.status,
    steps,
    infoEn: p.infoEn,
    infoHi: p.infoHi,
    sentAt: p.sentAt?.toISOString() ?? null,
    acknowledgedAt: p.acknowledgedAt?.toISOString() ?? null,
    checkedCount: steps.filter((s) => p.checked.includes(s.id)).length,
    patientName,
    forName,
    past: p.scheduledAt.getTime() < now.getTime(),
    recoveryDays: p.recoveryDays,
    reviewAfterDays: p.reviewAfterDays,
    reviewKind: p.reviewKind,
    expect: Array.isArray(p.expect) ? (p.expect as RecoveryNoteT[]) : [],
    recovery: doctorRecovery(p, checkins, now),
  };
}

export type ProcedurePlanDoctorView = ReturnType<typeof doctorView>;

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
  const checkins = await checkinsFor(
    db,
    rows.map((r) => r.id),
  );
  return rows.map((r) =>
    doctorView(
      r,
      names.get(r.patientUserId) ?? "Patient",
      r.familyMemberId ? (members.get(r.familyMemberId) ?? null) : null,
      checkins,
      now,
    ),
  );
}

const templatesView = () =>
  PROCEDURE_LIBRARY.map((t) => ({
    key: t.key,
    title: t.title,
    titleHi: t.titleHi,
    steps: t.steps,
    infoEn: t.infoEn,
    infoHi: t.infoHi,
    recoveryDays: t.recoveryDays,
    reviewAfterDays: t.reviewAfterDays,
    reviewKind: t.reviewKind,
    expect: t.expect,
  }));

/** The doctor's procedures: upcoming and the last 30 days (`appointmentId` narrows to one visit), plus the library. */
export async function doctorProcedures(
  db: PrismaClient,
  doctorUserId: string,
  opts: { appointmentId?: string | null } = {},
  now = new Date(),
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
  const rows = (await db.procedurePlan.findMany({
    where: opts.appointmentId
      ? { doctorUserId, appointmentId: opts.appointmentId }
      : {
          doctorUserId,
          OR: [
            { scheduledAt: { gte: new Date(now.getTime() - 30 * 24 * HOUR) } },
            { status: "planned" },
            {
              status: { not: "cancelled" },
              scheduledAt: { gte: new Date(now.getTime() - 95 * 24 * HOUR) },
              reviewAfterDays: { not: null },
            },
          ],
        },
    orderBy: { scheduledAt: "asc" },
    take: 200,
  })) as PlanRow[];
  return {
    plans: await doctorViews(db, rows, now),
    visit,
    templates: templatesView(),
  };
}

type PlanInput = Record<string, unknown>;

function cleanInput(input: PlanInput, templateKey: string, now: Date, prevAt?: Date) {
  const title = String(input.title ?? "").trim();
  if (!title) fail("VALIDATION_ERROR", "Give the procedure a name.");
  if (title.length > 120) fail("VALIDATION_ERROR", "The name is too long.");
  const at = new Date(String(input.scheduledAt ?? ""));
  if (Number.isNaN(at.getTime()))
    fail("VALIDATION_ERROR", "Choose the date and time.");
  const changedAt = !prevAt || prevAt.getTime() !== at.getTime();
  if (changedAt && at.getTime() <= now.getTime())
    fail("VALIDATION_ERROR", "Choose a date and time in the future.");
  if (at.getTime() > now.getTime() + 366 * 24 * HOUR)
    fail("VALIDATION_ERROR", "Choose a date within a year.");
  const money = (v: unknown, label: string) => {
    if (v === null || v === undefined || v === "") return null;
    const n = Math.round(Number(v));
    if (!Number.isFinite(n) || n < 0 || n > 10_000_000)
      fail("VALIDATION_ERROR", `${label} cost must be a number of rupees.`);
    return n;
  };
  const costMin = money(input.costMin, "Lowest");
  const costMax = money(input.costMax, "Highest");
  if (costMin != null && costMax != null && costMax < costMin)
    fail("VALIDATION_ERROR", "The highest cost is below the lowest.");
  const infoEn = String(input.infoEn ?? "").trim();
  if (infoEn.length < 20)
    fail(
      "VALIDATION_ERROR",
      "Write the information sheet: what happens, how long it takes and when to call.",
    );
  if (infoEn.length > 4000)
    fail("VALIDATION_ERROR", "The information sheet is too long.");
  const tpl = procedureTemplate(templateKey);
  let infoHi = String(input.infoHi ?? "").trim() || null;
  if (tpl && infoEn !== tpl.infoEn && infoHi === (tpl.infoHi || null))
    infoHi = null;
  let titleHi = String(input.titleHi ?? "").trim() || null;
  if (tpl && title !== tpl.title && titleHi === tpl.titleHi) titleHi = null;
  const place = String(input.place ?? "").trim().slice(0, 160) || null;
  return {
    title,
    titleHi: titleHi?.slice(0, 160) ?? null,
    scheduledAt: at,
    place,
    costMin,
    costMax,
    steps: cleanSteps(input.steps, templateKey),
    infoEn,
    infoHi: infoHi?.slice(0, 6000) ?? null,
    ...cleanRecovery(input, templateKey),
  };
}

async function noticeSent(
  db: PrismaClient,
  p: { id: string; patientUserId: string; title: string; scheduledAt: Date },
  doctorUserId: string,
  first: boolean,
) {
  const who = await doctorName(db, doctorUserId);
  await notifyUser(db, {
    userId: p.patientUserId,
    kind: "appointment",
    title: first
      ? `${who} planned your ${p.title}`
      : `Your ${p.title} plan was updated`,
    body: `${istLabel(p.scheduledAt)}. Open it to see how to get ready.`,
    href: `/patient/procedures#${p.id}`,
  });
}

/** Plan a procedure from a visit. `send: true` shows it to the patient now; otherwise it stays a draft. */
export async function createProcedurePlan(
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
    fail("FORBIDDEN", "You can't plan a procedure from this visit.", 403);
  const templateKey = procedureTemplate(String(input.templateKey ?? ""))
    ? String(input.templateKey)
    : "custom";
  const data = cleanInput(input, templateKey, now);
  const send = input.send === true;
  const p = await db.procedurePlan.create({
    data: {
      ...data,
      steps: data.steps,
      templateKey,
      doctorProfileId: a.doctorProfileId,
      doctorUserId,
      patientUserId: a.patientUserId,
      familyMemberId: a.familyMemberId,
      appointmentId: a.id,
      sentAt: send ? now : null,
    },
  });
  if (send) await noticeSent(db, p, doctorUserId, true);
  return { plan: (await doctorViews(db, [p as PlanRow], now))[0]! };
}

/** Edit a plan. Changing the information sheet asks the patient to read it again; a sent plan's patient is told it changed. */
export async function updateProcedurePlan(
  db: PrismaClient,
  doctorUserId: string,
  id: string,
  input: PlanInput,
  now = new Date(),
) {
  const prev = await ownPlan(db, doctorUserId, id);
  if (prev.status !== "planned")
    fail("CONFLICT", "This procedure is no longer planned.", 409);
  const data = cleanInput(input, prev.templateKey, now, prev.scheduledAt);
  const infoChanged =
    data.infoEn !== prev.infoEn ||
    data.infoHi !== prev.infoHi ||
    data.title !== prev.title;
  const send = input.send === true || !!prev.sentAt;
  const first = send && !prev.sentAt;
  const stepIds = new Set(data.steps.map((s) => s.id));
  const p = await db.procedurePlan.update({
    where: { id },
    data: {
      ...data,
      steps: data.steps,
      checked: prev.checked.filter((c) => stepIds.has(c)),
      sentAt: send ? (prev.sentAt ?? now) : null,
      ...(infoChanged ? { acknowledgedAt: null, acknowledgedBy: null } : {}),
    },
  });
  const changed =
    infoChanged ||
    prev.scheduledAt.getTime() !== data.scheduledAt.getTime() ||
    JSON.stringify(readSteps(prev.steps)) !== JSON.stringify(data.steps) ||
    prev.place !== data.place;
  if (first) await noticeSent(db, p, doctorUserId, true);
  else if (prev.sentAt && changed) await noticeSent(db, p, doctorUserId, false);
  return { plan: (await doctorViews(db, [p as PlanRow], now))[0]! };
}

/** Mark a plan done or cancelled. The patient is told about a cancellation. */
export async function setProcedureStatus(
  db: PrismaClient,
  doctorUserId: string,
  id: string,
  input: { status?: unknown },
  now = new Date(),
) {
  const prev = await ownPlan(db, doctorUserId, id);
  const status = input.status;
  if (status !== "done" && status !== "cancelled")
    fail("VALIDATION_ERROR", "Choose done or cancelled.");
  if (prev.status !== "planned")
    fail("CONFLICT", "This procedure is no longer planned.", 409);
  const p = await db.procedurePlan.update({
    where: { id },
    data: { status },
  });
  if (status === "cancelled" && prev.sentAt)
    await notifyUser(db, {
      userId: prev.patientUserId,
      kind: "appointment",
      title: `Your ${prev.title} is cancelled`,
      body: `It was planned for ${istLabel(prev.scheduledAt)}. The clinic will tell you if there is a new date.`,
      href: `/patient/procedures#${prev.id}`,
    });
  return { plan: (await doctorViews(db, [p as PlanRow], now))[0]! };
}

/* ------------------------------------------------------------ patient */

async function patientPlan(db: PrismaClient, userId: string, id: string) {
  const p = await db.procedurePlan.findFirst({
    where: { id, patientUserId: userId, sentAt: { not: null } },
  });
  if (!p) fail("NOT_FOUND", "Procedure plan not found.", 404);
  return p as PlanRow;
}

/** The patient's procedures that the doctor has sent: upcoming first, then the last 30 days. */
export async function myProcedures(
  db: PrismaClient,
  userId: string,
  lang: "en" | "hi" = "en",
  now = new Date(),
) {
  const rows = (await db.procedurePlan.findMany({
    where: {
      patientUserId: userId,
      sentAt: { not: null },
      OR: [
        { scheduledAt: { gte: new Date(now.getTime() - 30 * 24 * HOUR) } },
        {
          status: { not: "cancelled" },
          scheduledAt: { gte: new Date(now.getTime() - 95 * 24 * HOUR) },
          reviewAfterDays: { not: null },
        },
      ],
    },
    orderBy: { scheduledAt: "asc" },
    take: 50,
  })) as PlanRow[];
  const docs = await db.doctorProfile.findMany({
    where: { userId: { in: [...new Set(rows.map((r) => r.doctorUserId))] } },
    select: {
      userId: true,
      slug: true,
      displayName: true,
      user: { select: { name: true } },
    },
  });
  const docName = new Map(
    docs.map((d) => [d.userId, d.displayName || d.user.name]),
  );
  const docSlug = new Map(docs.map((d) => [d.userId, d.slug]));
  const checkins = await checkinsFor(
    db,
    rows.map((r) => r.id),
  );
  const phones = new Map<string, string | null>();
  for (const r of rows)
    if (r.appointmentId && !phones.has(r.appointmentId) && r.scheduledAt <= now)
      phones.set(r.appointmentId, await clinicPhone(db, r.appointmentId));
  const members = await memberNames(
    db,
    rows.map((r) => r.familyMemberId),
  );
  const view = (p: PlanRow) => {
    const steps = stepViews(p, lang);
    const upcoming = p.status === "planned" && p.scheduledAt > now;
    const next = upcoming
      ? steps
          .filter((s) => s.at && !s.done && new Date(s.at) > now)
          .sort((x, y) => x.at!.localeCompare(y.at!))[0] ?? null
      : null;
    return {
      id: p.id,
      title: (lang === "hi" && p.titleHi) || p.title,
      doctorName: docName.get(p.doctorUserId) ?? "Your doctor",
      forName: p.familyMemberId
        ? (members.get(p.familyMemberId) ?? null)
        : null,
      scheduledAt: p.scheduledAt.toISOString(),
      whenLabel: istLabel(p.scheduledAt),
      place: p.place,
      cost: costView(p),
      status: p.status,
      upcoming,
      steps,
      doneCount: steps.filter((s) => s.done).length,
      next: next ? { text: next.text, atLabel: next.atLabel } : null,
      info: (lang === "hi" && p.infoHi) || p.infoEn,
      acknowledgedAt: p.acknowledgedAt?.toISOString() ?? null,
      recovery: recoveryView(p, checkins, lang, now),
      phone: p.appointmentId ? (phones.get(p.appointmentId) ?? null) : null,
      bookHref: docSlug.has(p.doctorUserId)
        ? `/book/${docSlug.get(p.doctorUserId)}`
        : null,
    };
  };
  const all = rows.map(view);
  return {
    lang,
    upcoming: all.filter((p) => p.upcoming),
    recovery: all.filter((p) => !p.upcoming && p.recovery),
    past: all.filter((p) => !p.upcoming && !p.recovery).reverse(),
  };
}

export type MyProceduresView = Awaited<ReturnType<typeof myProcedures>>;

/** Tick or untick a preparation step. */
export async function checkProcedureStep(
  db: PrismaClient,
  userId: string,
  id: string,
  input: { stepId?: unknown; done?: unknown },
) {
  const p = await patientPlan(db, userId, id);
  const stepId = String(input.stepId ?? "");
  if (!readSteps(p.steps).some((s) => s.id === stepId))
    fail("VALIDATION_ERROR", "That step isn't in this plan.");
  const set = new Set(p.checked);
  if (input.done === false) set.delete(stepId);
  else set.add(stepId);
  await db.procedurePlan.update({
    where: { id },
    data: { checked: [...set] },
  });
  return { checked: [...set] };
}

/** "I have read and understood" the information sheet. */
export async function acknowledgeProcedure(
  db: PrismaClient,
  userId: string,
  id: string,
  now = new Date(),
) {
  const p = await patientPlan(db, userId, id);
  if (p.status === "cancelled")
    fail("CONFLICT", "This procedure is cancelled.", 409);
  const at = p.acknowledgedAt ?? now;
  if (!p.acknowledgedAt)
    await db.procedurePlan.update({
      where: { id },
      data: { acknowledgedAt: at, acknowledgedBy: userId },
    });
  return { acknowledgedAt: at.toISOString() };
}

/* ------------------------------------------------------------ sweep */

async function claim(db: PrismaClient, userId: string, key: string) {
  const r = await db.patientMoment.createMany({
    data: [{ userId, key, notifiedAt: new Date() }],
    skipDuplicates: true,
  });
  return r.count > 0;
}

/** Timed reminders for sent, planned procedures in the next few days: each step an hour before it applies (never at night) and an evening-before note. Each goes once per procedure time. */
export async function sendProcedureReminders(
  db: PrismaClient,
  now = new Date(),
) {
  const plans = (await db.procedurePlan.findMany({
    where: {
      status: "planned",
      sentAt: { not: null },
      scheduledAt: { gt: now, lte: new Date(now.getTime() + 4 * 24 * HOUR) },
    },
    take: 500,
  })) as PlanRow[];
  let sent = 0;
  for (const p of plans) {
    const stamp = p.scheduledAt.toISOString();
    const eve = eveReminderTime(p.scheduledAt);
    if (eve <= now && p.sentAt! < eve) {
      if (await claim(db, p.patientUserId, `proc:${p.id}:eve:${stamp}`)) {
        await notifyUser(db, {
          userId: p.patientUserId,
          kind: "reminder",
          title: `Your ${p.title} is tomorrow`,
          body: `${istLabel(p.scheduledAt)}${p.place ? `, ${p.place}` : ""}. Check your list so you are ready.`,
          href: `/patient/procedures#${p.id}`,
        });
        sent++;
      }
    }
    for (const s of readSteps(p.steps)) {
      if (!s.remind) continue;
      const at = stepTime(p.scheduledAt, s.hoursBefore);
      if (!at || at <= now || reminderTime(at) > now) continue;
      if (!(await claim(db, p.patientUserId, `proc:${p.id}:${s.id}:${stamp}`)))
        continue;
      await notifyUser(db, {
        userId: p.patientUserId,
        kind: "reminder",
        title: `From ${istLabel(at)}: ${s.text.replace(/\.$/, "")}`,
        body: `To get ready for your ${p.title} at ${istLabel(p.scheduledAt)}.`,
        href: `/patient/procedures#${p.id}`,
      });
      sent++;
    }
  }
  return { procedureReminders: sent };
}
