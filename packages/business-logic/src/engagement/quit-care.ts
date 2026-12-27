import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { dayLabel, daysBetween, exAddDays, exIstDay } from "./exercises";
import { notifyUser } from "./inbox";
import { STAY_ANSWER_LABEL, type StayAnswer } from "./quit-rewards";
import {
  QUIT_PRODUCTS,
  QUIT_PRODUCT_LABEL,
  QUIT_REASONS,
  quitProgress,
  setupQuitPlan,
  type QuitAction,
  type QuitProduct,
} from "./quit";

/**
 * Plan N2: the doctor and clinic side of quitting tobacco. A doctor can start
 * a quit plan for a patient at a visit, record a dependence test, see who is
 * trying to quit and who may need a call, and note how each call went. Clinic
 * owners see quit rates at 30 and 90 days for each doctor, and can start a
 * quit tobacco camp from a ready-made template.
 */

const bad = (msg: string) =>
  new AuthorizationError("VALIDATION_ERROR", msg, 400);

// ---------------------------------------------------------------------------
// Dependence test (the six-question Fagerström test, worded for any tobacco)

export const DEPENDENCE_QUESTIONS = [
  {
    key: "first",
    text: "How soon after waking up do you first use tobacco?",
    options: [
      { label: "Within 5 minutes", points: 3 },
      { label: "6 to 30 minutes", points: 2 },
      { label: "31 to 60 minutes", points: 1 },
      { label: "After 60 minutes", points: 0 },
    ],
  },
  {
    key: "hard",
    text: "Is it hard not to use it where it isn't allowed (temple, cinema, bus)?",
    options: [
      { label: "Yes", points: 1 },
      { label: "No", points: 0 },
    ],
  },
  {
    key: "hate",
    text: "Which one would you hate most to give up?",
    options: [
      { label: "The first one in the morning", points: 1 },
      { label: "Any other", points: 0 },
    ],
  },
  {
    key: "many",
    text: "How many a day?",
    options: [
      { label: "10 or fewer", points: 0 },
      { label: "11 to 20", points: 1 },
      { label: "21 to 30", points: 2 },
      { label: "31 or more", points: 3 },
    ],
  },
  {
    key: "morning",
    text: "Do you use more in the first hours after waking than in the rest of the day?",
    options: [
      { label: "Yes", points: 1 },
      { label: "No", points: 0 },
    ],
  },
  {
    key: "ill",
    text: "Do you use it even when you are ill in bed most of the day?",
    options: [
      { label: "Yes", points: 1 },
      { label: "No", points: 0 },
    ],
  },
] as const;

export type DependenceKey = (typeof DEPENDENCE_QUESTIONS)[number]["key"];
export type DependenceLevel =
  "veryLow" | "low" | "medium" | "high" | "veryHigh";

export const DEPENDENCE_LEVEL_LABEL: Record<DependenceLevel, string> = {
  veryLow: "Very low",
  low: "Low",
  medium: "Medium",
  high: "High",
  veryHigh: "Very high",
};

/** Pure: answers are option indexes by question key. Returns null unless all six are answered. */
export function dependenceScore(answers: unknown): number | null {
  if (!answers || typeof answers !== "object") return null;
  const a = answers as Record<string, unknown>;
  let total = 0;
  for (const q of DEPENDENCE_QUESTIONS) {
    const i = Number(a[q.key]);
    if (!Number.isInteger(i) || i < 0 || i >= q.options.length) return null;
    total += q.options[i]!.points;
  }
  return total;
}

/** Pure: the usual bands for the 0 to 10 score. */
export function dependenceLevel(score: number): DependenceLevel {
  if (score <= 2) return "veryLow";
  if (score <= 4) return "low";
  if (score === 5) return "medium";
  if (score <= 7) return "high";
  return "veryHigh";
}

function readAnswers(raw: unknown) {
  const score = dependenceScore(raw);
  if (score == null) throw bad("Answer all six dependence questions.");
  const a = raw as Record<string, unknown>;
  const answers = Object.fromEntries(
    DEPENDENCE_QUESTIONS.map((q) => [q.key, Number(a[q.key])]),
  );
  return { score, answers };
}

// ---------------------------------------------------------------------------
// Where each person stands

export const QUIT_CALL_OUTCOMES = [
  "well",
  "hard",
  "using",
  "no_answer",
  "message",
] as const;
export type QuitCallOutcome = (typeof QUIT_CALL_OUTCOMES)[number];
export const QUIT_CALL_LABEL: Record<QuitCallOutcome, string> = {
  well: "Spoke, staying tobacco-free",
  hard: "Spoke, finding it hard",
  using: "Using again, talked about a new date",
  no_answer: "No answer",
  message: "Left a message",
};

export type QuitState =
  "using" | "slipping" | "quiet" | "onTrack" | "notStarted" | "ended";

export const QUIT_STATE_LABEL: Record<QuitState, string> = {
  using: "Back to using",
  slipping: "Slipped this week",
  quiet: "No tick for 5 days",
  onTrack: "On track",
  notStarted: "Quit date ahead",
  ended: "Plan stopped",
};

const STATE_WEIGHT: Record<QuitState, number> = {
  using: 4,
  slipping: 3,
  quiet: 2,
  onTrack: 0,
  notStarted: 0,
  ended: 0,
};

/** A called patient drops out of "Needs a call" for this many days. */
export const QUIT_CALL_QUIET_DAYS = 7;

type DayRow = { day: string; status: string };

/**
 * Pure: how the current attempt is going. Back to using or a slip in the last
 * 7 days come first; then no tick for 5 days or more after the quit date.
 */
export function quitState(
  plan: { status: string; quitDate: string },
  days: DayRow[],
  today: string,
): QuitState {
  if (plan.status !== "active") return "ended";
  if (plan.quitDate > today) return "notStarted";
  const week = exAddDays(today, -6);
  const recent = days.filter((d) => d.day >= week && d.day >= plan.quitDate);
  const latest = [...days].sort((a, b) => b.day.localeCompare(a.day))[0];
  if (latest?.status === "used" || recent.some((d) => d.status === "used"))
    return "using";
  if (recent.some((d) => d.status === "slip")) return "slipping";
  const lastTick = latest?.day ?? null;
  const since = daysBetween(lastTick ?? plan.quitDate, today);
  if (since >= 5) return "quiet";
  return "onTrack";
}

/**
 * Pure: tobacco-free at day N of the attempt, the usual "7-day" measure: the
 * plan is still active, the quit date is at least N days back and nothing in
 * the last 7 days was a slip or back to using. Unticked days count as free,
 * as on the person's own page.
 */
export function quitAt(
  plan: { status: string; quitDate: string },
  days: DayRow[],
  today: string,
  n: number,
): { eligible: boolean; quit: boolean } {
  const eligible = plan.quitDate <= exAddDays(today, -n);
  if (!eligible) return { eligible, quit: false };
  if (plan.status !== "active") return { eligible, quit: false };
  const week = exAddDays(today, -6);
  const quit = !days.some(
    (d) => d.day >= week && (d.status === "slip" || d.status === "used"),
  );
  return { eligible, quit };
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);

// ---------------------------------------------------------------------------
// Doctor

export async function doctorProfileOf(db: PrismaClient, doctorUserId: string) {
  const d = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: { id: true, displayName: true, user: { select: { name: true } } },
  });
  if (!d)
    throw new AuthorizationError("NOT_FOUND", "Doctor profile not found.", 404);
  return { ...d, name: d.displayName?.trim() || d.user.name || "Doctor" };
}

/** Appointments that mean the doctor really sees this person: booked and confirmed, or seen. */
export const VISIT_STATUSES = [
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
  "COMPLETED",
] as const;

/** People seen by these doctors (as themselves) in the last two years: patient → most recent of these doctors. */
export async function patientsOf(
  db: PrismaClient,
  doctorProfileIds: string[],
  now: Date,
) {
  if (!doctorProfileIds.length) return new Map<string, string>();
  const rows = await db.appointment.findMany({
    where: {
      doctorProfileId: { in: doctorProfileIds },
      familyMemberId: null,
      status: { in: [...VISIT_STATUSES] },
      startsAt: { gte: new Date(now.getTime() - 730 * 86_400_000) },
    },
    orderBy: { startsAt: "desc" },
    select: { patientUserId: true, doctorProfileId: true },
    take: 20000,
  });
  const out = new Map<string, string>();
  for (const r of rows)
    if (!out.has(r.patientUserId)) out.set(r.patientUserId, r.doctorProfileId);
  return out;
}

export async function seenBy(
  db: PrismaClient,
  doctorProfileId: string,
  patientUserId: string,
) {
  const seen = patientUserId
    ? await db.appointment.findFirst({
        where: {
          doctorProfileId,
          patientUserId,
          familyMemberId: null,
          status: { in: [...VISIT_STATUSES] },
        },
        select: { id: true },
      })
    : null;
  if (!seen)
    throw new AuthorizationError(
      "NOT_FOUND",
      "That patient wasn't found in your visits.",
      404,
    );
}

type Plan = {
  userId: string;
  products: string[];
  perDay: number;
  costPerDay: number;
  quitDate: string;
  status: string;
  attempt: number;
  startedByDoctorId: string | null;
  dependence: number | null;
  dependenceDay: string | null;
};

/** Plans, their current attempt's days and owner names for these people. */
async function plansFor(db: PrismaClient, userIds: string[]) {
  if (!userIds.length)
    return {
      plans: [] as Plan[],
      days: new Map<string, DayRow[]>(),
      stays: new Map<string, { checkpoint: number; answer: StayAnswer }[]>(),
    };
  const plans = await db.quitPlan.findMany({
    where: { userId: { in: userIds } },
    select: {
      userId: true,
      products: true,
      perDay: true,
      costPerDay: true,
      quitDate: true,
      status: true,
      attempt: true,
      startedByDoctorId: true,
      dependence: true,
      dependenceDay: true,
    },
  });
  const rows = plans.length
    ? await db.quitDay.findMany({
        where: { userId: { in: plans.map((p) => p.userId) } },
        select: { userId: true, day: true, status: true, attempt: true },
      })
    : [];
  const attempt = new Map(plans.map((p) => [p.userId, p.attempt]));
  const days = new Map<string, DayRow[]>();
  for (const r of rows) {
    if (attempt.get(r.userId) !== r.attempt) continue;
    const l = days.get(r.userId) ?? [];
    l.push({ day: r.day, status: r.status });
    days.set(r.userId, l);
  }
  // Plan N3: answers to "still tobacco-free?" at 6 and 12 months, current attempt.
  const follow = plans.length
    ? await db.quitFollowup.findMany({
        where: { userId: { in: plans.map((p) => p.userId) } },
        select: { userId: true, attempt: true, checkpoint: true, answer: true },
        orderBy: { checkpoint: "asc" },
      })
    : [];
  const stays = new Map<string, { checkpoint: number; answer: StayAnswer }[]>();
  for (const f of follow) {
    if (attempt.get(f.userId) !== f.attempt) continue;
    const l = stays.get(f.userId) ?? [];
    l.push({ checkpoint: f.checkpoint, answer: f.answer as StayAnswer });
    stays.set(f.userId, l);
  }
  return { plans, days, stays };
}

type CallRow = {
  outcome: QuitCallOutcome;
  outcomeLabel: string;
  note: string | null;
  dayLabel: string;
  byName: string;
  daysAgo: number;
};

/** Doctor: who is trying to quit, who may need a call, recent patients to start a plan with, and the dependence questions. */
export async function doctorQuitCare(
  db: PrismaClient,
  doctorUserId: string,
  now = new Date(),
) {
  const d = await doctorProfileOf(db, doctorUserId);
  const today = exIstDay(now);
  const patients = await patientsOf(db, [d.id], now);
  const startedHere = await db.quitPlan.findMany({
    where: { startedByDoctorId: d.id },
    select: { userId: true },
  });
  const ids = [
    ...new Set([...patients.keys(), ...startedHere.map((p) => p.userId)]),
  ];
  const { plans, days, stays } = await plansFor(db, ids);
  const planIds = plans.map((p) => p.userId);
  const [users, calls, recent] = await Promise.all([
    db.user.findMany({
      where: { id: { in: planIds } },
      select: { id: true, name: true, phone: true },
    }),
    planIds.length
      ? db.quitCall.findMany({
          where: { doctorProfileId: d.id, patientUserId: { in: planIds } },
          orderBy: { createdAt: "desc" },
          take: 5000,
        })
      : [],
    db.appointment.findMany({
      where: {
        doctorProfileId: d.id,
        familyMemberId: null,
        startsAt: {
          gte: new Date(now.getTime() - 90 * 86_400_000),
          lte: new Date(now.getTime() + 14 * 86_400_000),
        },
      },
      orderBy: { startsAt: "desc" },
      select: { patientUserId: true, startsAt: true },
      take: 2000,
    }),
  ]);
  const callers = await db.user.findMany({
    where: { id: { in: [...new Set(calls.map((c) => c.byUserId))] } },
    select: { id: true, name: true },
  });
  const callerName = new Map(callers.map((u) => [u.id, u.name ?? "Team"]));
  const lastCall = new Map<string, (typeof calls)[number]>();
  for (const c of calls)
    if (!lastCall.has(c.patientUserId)) lastCall.set(c.patientUserId, c);
  const user = new Map(users.map((u) => [u.id, u]));

  const rows = plans.map((p) => {
    const ds = days.get(p.userId) ?? [];
    const state = quitState(p, ds, today);
    const prog = quitProgress(p, ds, today);
    const c = lastCall.get(p.userId);
    const callDay = c ? exIstDay(c.createdAt) : null;
    const slips14 = ds.filter(
      (x) => x.day >= exAddDays(today, -13) && x.status === "slip",
    ).length;
    const call: CallRow | null = c
      ? {
          outcome: c.outcome as QuitCallOutcome,
          outcomeLabel:
            QUIT_CALL_LABEL[c.outcome as QuitCallOutcome] ?? c.outcome,
          note: c.note,
          dayLabel: dayLabel(callDay!),
          byName: callerName.get(c.byUserId) ?? "Team",
          daysAgo: daysBetween(callDay!, today),
        }
      : null;
    return {
      patientUserId: p.userId,
      name: user.get(p.userId)?.name ?? "Patient",
      phone: user.get(p.userId)?.phone ?? null,
      products: p.products.map(
        (x) => QUIT_PRODUCT_LABEL[x as QuitProduct] ?? x,
      ),
      perDay: p.perDay,
      quitDateLabel: dayLabel(p.quitDate),
      attempt: p.attempt,
      state,
      stateLabel: QUIT_STATE_LABEL[state],
      weight: STATE_WEIGHT[state],
      sinceQuit: prog.sinceQuit,
      daysToGo: prog.daysToGo,
      freeDays: prog.freeDays,
      streak: prog.streak,
      slips14,
      dependence:
        p.dependence != null
          ? {
              score: p.dependence,
              level: dependenceLevel(p.dependence),
              label: DEPENDENCE_LEVEL_LABEL[dependenceLevel(p.dependence)],
              dayLabel: p.dependenceDay ? dayLabel(p.dependenceDay) : null,
            }
          : null,
      startedByYou: p.startedByDoctorId === d.id,
      stay: (() => {
        const l = stays.get(p.userId);
        const last = l?.[l.length - 1];
        return last
          ? {
              checkpoint: last.checkpoint,
              answer: last.answer,
              label: `${last.checkpoint === 12 ? "1 year" : "6 months"}: ${STAY_ANSWER_LABEL[last.answer] ?? last.answer}`,
            }
          : null;
      })(),
      lastCall: call,
    };
  });
  const calledRecently = (r: (typeof rows)[number]) =>
    r.lastCall != null &&
    r.lastCall.daysAgo < QUIT_CALL_QUIET_DAYS &&
    r.lastCall.outcome !== "no_answer";
  const active = rows.filter((r) => r.state !== "ended");
  const needCall = active
    .filter((r) => r.weight > 0 && !calledRecently(r))
    .sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name));
  const others = active
    .filter((r) => !needCall.includes(r))
    .sort(
      (a, b) =>
        Number(a.state === "notStarted") - Number(b.state === "notStarted") ||
        b.freeDays - a.freeDays ||
        a.name.localeCompare(b.name),
    );

  const r30 = plans.map((p) => quitAt(p, days.get(p.userId) ?? [], today, 30));
  const e30 = r30.filter((x) => x.eligible).length;
  const q30 = r30.filter((x) => x.quit).length;
  const monthStart = `${today.slice(0, 7)}-01`;
  const monthCalls = calls.filter((c) => exIstDay(c.createdAt) >= monthStart);

  const withPlan = new Set(
    plans.filter((p) => p.status === "active").map((p) => p.userId),
  );
  const seenRecent = new Map<string, Date>();
  for (const a of recent)
    if (!seenRecent.has(a.patientUserId) && !withPlan.has(a.patientUserId))
      seenRecent.set(a.patientUserId, a.startsAt);
  const recentUsers = seenRecent.size
    ? await db.user.findMany({
        where: { id: { in: [...seenRecent.keys()] } },
        select: { id: true, name: true },
      })
    : [];
  const startable = recentUsers
    .map((u) => ({
      patientUserId: u.id,
      name: u.name ?? "Patient",
      visitLabel: dayLabel(exIstDay(seenRecent.get(u.id)!)),
      hasPlan: plans.some((p) => p.userId === u.id),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    todayLabel: dayLabel(today),
    today,
    needCall,
    others,
    counts: {
      trying: active.length,
      onTrack: active.filter((r) => r.state === "onTrack").length,
      needCall: needCall.length,
      startedByYou: rows.filter((r) => r.startedByYou).length,
      callsMonth: monthCalls.length,
      quit30: pct(q30, e30),
      eligible30: e30,
    },
    startable,
    products: QUIT_PRODUCTS.map((k) => ({
      key: k,
      label: QUIT_PRODUCT_LABEL[k],
    })),
    reasons: QUIT_REASONS,
    questions: DEPENDENCE_QUESTIONS.map((q) => ({
      key: q.key,
      text: q.text,
      options: q.options.map((o) => o.label),
    })),
    outcomes: QUIT_CALL_OUTCOMES.map((k) => ({
      key: k,
      label: QUIT_CALL_LABEL[k],
    })),
  };
}

export type DoctorQuitCare = Awaited<ReturnType<typeof doctorQuitCare>>;

type DoctorQuitInput = QuitAction & {
  action?: unknown;
  patientUserId?: unknown;
  answers?: unknown;
  outcome?: unknown;
};

/**
 * Doctor actions:
 * - `{ action: "start", patientUserId, products, perDay, costPerDay, quitDate, reasons, answers? }`
 * - `{ action: "dependence", patientUserId, answers }`
 * - `{ action: "call", patientUserId, outcome, note? }`
 */
export async function updateDoctorQuitCare(
  db: PrismaClient,
  doctorUserId: string,
  input: DoctorQuitInput,
  now = new Date(),
) {
  const d = await doctorProfileOf(db, doctorUserId);
  const today = exIstDay(now);
  const patientUserId = String(input?.patientUserId ?? "");
  const action = String(input?.action ?? "");
  if (!["start", "dependence", "call"].includes(action))
    throw bad("Unknown action.");
  await seenBy(db, d.id, patientUserId);

  if (action === "start") {
    const existing = await db.quitPlan.findUnique({
      where: { userId: patientUserId },
      select: { status: true },
    });
    if (existing?.status === "ended")
      throw bad("The patient ended this. Ask them to start it again.");
    if (existing?.status === "active")
      throw bad(
        "This patient already has a quit plan. Add the dependence test from the list instead.",
      );
    const dep =
      input.answers != null && input.answers !== ""
        ? readAnswers(input.answers)
        : null;
    await setupQuitPlan(db, patientUserId, input, today);
    await db.quitPlan.update({
      where: { userId: patientUserId },
      data: {
        startedByDoctorId: d.id,
        ...(dep
          ? {
              dependence: dep.score,
              dependenceAnswers: dep.answers,
              dependenceDay: today,
            }
          : {}),
      },
    });
    const plan = await db.quitPlan.findUnique({
      where: { userId: patientUserId },
      select: { quitDate: true },
    });
    await notifyUser(
      db,
      {
        userId: patientUserId,
        kind: "health",
        title: `${d.name} started a quit tobacco plan with you`,
        body: `Your quit date is ${dayLabel(plan!.quitDate)}. Tick each day, see the money you save and get help when a craving comes.`,
        href: "/patient/quit",
      },
      { now, push: true },
    );
  } else if (action === "dependence") {
    const plan = await db.quitPlan.findUnique({
      where: { userId: patientUserId },
      select: { id: true },
    });
    if (!plan) throw bad("Start a quit plan for this patient first.");
    const dep = readAnswers(input.answers);
    await db.quitPlan.update({
      where: { userId: patientUserId },
      data: {
        dependence: dep.score,
        dependenceAnswers: dep.answers,
        dependenceDay: today,
      },
    });
  } else {
    const outcome = String(input.outcome ?? "");
    if (!(QUIT_CALL_OUTCOMES as readonly string[]).includes(outcome))
      throw bad("Pick how the call went.");
    const note =
      typeof input.note === "string" && input.note.trim()
        ? input.note.trim().slice(0, 300)
        : null;
    await db.quitCall.create({
      data: {
        doctorProfileId: d.id,
        byUserId: doctorUserId,
        patientUserId,
        outcome,
        note,
        createdAt: now,
      },
    });
  }
  return doctorQuitCare(db, doctorUserId, now);
}

// ---------------------------------------------------------------------------
// Clinic

/** A ready-made quit tobacco camp for the clinic's camps page. */
export const QUIT_CAMP_TEMPLATE = {
  kind: "camp",
  topic: "tobacco",
  title: "Quit tobacco camp",
  summary:
    "Free help to stop smoking, bidi, gutka or khaini: a dependence check, a quit date and follow-up calls",
  details:
    "Meet a doctor for a short talk about your tobacco use and a simple dependence check. Together you pick a quit date and make a plan in the DoctorX app: a daily tick, money saved and help when a craving comes. Our team calls you in the first weeks to see how it is going. Family members are welcome. Free quitline: 1800-11-2356.",
  audience: "Anyone who smokes or chews tobacco, and their family",
} as const;

/** Clinic owner: people trying to quit across the clinic's doctors, and quit rates at 30 and 90 days per doctor. */
export async function clinicQuitCare(
  db: PrismaClient,
  clinicId: string,
  now = new Date(),
) {
  const today = exIstDay(now);
  const assoc = await db.clinicDoctorAssociation.findMany({
    where: { clinicId, status: "ACTIVE" },
    select: {
      doctorProfileId: true,
      doctor: {
        select: { displayName: true, user: { select: { name: true } } },
      },
    },
  });
  const docNames = new Map(
    assoc.map((a) => [
      a.doctorProfileId,
      a.doctor.displayName?.trim() || a.doctor.user.name || "Doctor",
    ]),
  );
  const docIds = [...docNames.keys()];
  const patients = await patientsOf(db, docIds, now);
  const startedHere = docIds.length
    ? await db.quitPlan.findMany({
        where: { startedByDoctorId: { in: docIds } },
        select: { userId: true, startedByDoctorId: true },
      })
    : [];
  // A plan belongs to the doctor who started it, otherwise the patient's latest doctor here.
  const owner = new Map(patients);
  for (const s of startedHere) owner.set(s.userId, s.startedByDoctorId!);
  const { plans, days, stays } = await plansFor(db, [...owner.keys()]);
  const monthStart = `${today.slice(0, 7)}-01`;
  const calls = docIds.length
    ? await db.quitCall.findMany({
        where: {
          doctorProfileId: { in: docIds },
          createdAt: { gte: new Date(`${monthStart}T00:00:00+05:30`) },
        },
        select: { doctorProfileId: true, outcome: true },
      })
    : [];

  const stayCount = (list: Plan[], checkpoint: number) => {
    const answers = list
      .map((p) => stays.get(p.userId)?.find((x) => x.checkpoint === checkpoint))
      .filter((x) => x != null);
    return {
      asked: answers.length,
      free: answers.filter((x) => x.answer === "free").length,
    };
  };
  const stat = (list: Plan[]) => {
    const rows = list.map((p) => {
      const ds = days.get(p.userId) ?? [];
      return {
        state: quitState(p, ds, today),
        d30: quitAt(p, ds, today, 30),
        d90: quitAt(p, ds, today, 90),
      };
    });
    const e30 = rows.filter((r) => r.d30.eligible).length;
    const q30 = rows.filter((r) => r.d30.quit).length;
    const e90 = rows.filter((r) => r.d90.eligible).length;
    const q90 = rows.filter((r) => r.d90.quit).length;
    return {
      trying: rows.filter((r) => r.state !== "ended").length,
      onTrack: rows.filter((r) => r.state === "onTrack").length,
      needHelp: rows.filter(
        (r) =>
          r.state === "using" || r.state === "slipping" || r.state === "quiet",
      ).length,
      eligible30: e30,
      quit30: q30,
      rate30: pct(q30, e30),
      eligible90: e90,
      quit90: q90,
      rate90: pct(q90, e90),
      stay6: stayCount(list, 6),
      stay12: stayCount(list, 12),
    };
  };

  const perDoctor = docIds
    .map((id) => {
      const mine = plans.filter((p) => owner.get(p.userId) === id);
      return {
        doctor: docNames.get(id)!,
        started: plans.filter((p) => p.startedByDoctorId === id).length,
        calls: calls.filter((c) => c.doctorProfileId === id).length,
        ...stat(mine),
      };
    })
    .filter((p) => p.trying > 0 || p.eligible30 > 0 || p.calls > 0)
    .sort((a, b) => b.trying - a.trying || a.doctor.localeCompare(b.doctor));

  return {
    monthLabel: new Intl.DateTimeFormat("en-GB", {
      month: "long",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }).format(now),
    totals: {
      ...stat(plans),
      started: plans.filter((p) => p.startedByDoctorId != null).length,
      callsMonth: calls.length,
    },
    byOutcome: QUIT_CALL_OUTCOMES.map((k) => ({
      key: k,
      label: QUIT_CALL_LABEL[k],
      count: calls.filter((c) => c.outcome === k).length,
    })),
    perDoctor,
    camp: QUIT_CAMP_TEMPLATE,
  };
}

export type ClinicQuitCare = Awaited<ReturnType<typeof clinicQuitCare>>;
