import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { dayLabel, daysBetween, exAddDays, exIstDay } from "./exercises";
import { notifyUser } from "./inbox";
import {
  JT_AREAS,
  JT_AREA_LIST,
  JT_RED_FLAGS,
  JT_WORSE,
  jointWeek,
  jtBadRun,
  jtPainBand,
  type JtArea,
  type JtBand,
  type JtDayRow,
} from "./joints";
import { doctorProfileOf, patientsOf, seenBy } from "./quit-care";

/**
 * Plan R2: the doctor and clinic side of Easy joints. A doctor sees their
 * patients using it: a warning sign, pain going up, few exercise days and
 * patients gone quiet come first. They can start Easy joints for a patient at
 * a visit with the joints to work on, set a review date, and note how each
 * call went. Clinic owners see pain and exercise per doctor, reviews due, how
 * calls went, and can start a joint and back care camp from a template.
 */

const bad = (msg: string) =>
  new AuthorizationError("VALIDATION_ERROR", msg, 400);

export const JOINT_CALL_OUTCOMES = [
  "well",
  "advice",
  "exercises",
  "visit",
  "no_answer",
  "message",
] as const;
export type JointCallOutcome = (typeof JOINT_CALL_OUTCOMES)[number];
export const JOINT_CALL_LABEL: Record<JointCallOutcome, string> = {
  well: "Spoke, doing well",
  advice: "Gave advice on pain or daily habits",
  exercises: "Changed the exercises",
  visit: "Asked to come in",
  no_answer: "No answer",
  message: "Left a message",
};

export type JointState =
  "warning" | "rising" | "no_exercise" | "quiet" | "steady" | "new" | "ended";
export const JOINT_STATE_LABEL: Record<JointState, string> = {
  warning: "Warning sign in the last 2 weeks",
  rising: "Pain going up",
  no_exercise: "Few exercise days",
  quiet: "Not noted for a week",
  steady: "Steady",
  new: "Just started",
  ended: "Paused",
};
const STATE_WEIGHT: Record<JointState, number> = {
  warning: 5,
  rising: 4,
  no_exercise: 3,
  quiet: 2,
  new: 1,
  steady: 0,
  ended: -1,
};

export const JOINT_BAND_LABEL: Record<JtBand, string> = {
  mild: "Mild",
  moderate: "Moderate",
  severe: "Severe",
};

/** A patient called in this many days isn't asked for again (unless there was no answer). */
export const JOINT_CALL_QUIET_DAYS = 7;
/** A review can be set at most this many days ahead. */
export const JOINT_REVIEW_MAX_DAYS = 180;
/** The weekly average going up by this many points counts as pain going up. */
export const JOINT_RISE = 2;

export type JcDay = JtDayRow & { warnings: string[] };

const mean = (xs: number[]) =>
  xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null;
const one = (x: number | null) => (x == null ? null : Math.round(x * 10) / 10);

/** Pure: whether pain went up — the weekly average up by 2 or more, or 3 hard days of the last 4 noted. */
export function jointRising(days: JtDayRow[], today: string) {
  const from = exAddDays(today, -13);
  const recent = days.filter((d) => d.day >= from && d.day <= today);
  if (jtBadRun(recent)) return true;
  const weekFrom = exAddDays(today, -6);
  const pains = (xs: JtDayRow[]) =>
    xs.filter((d) => d.pain != null).map((d) => d.pain as number);
  const avg = mean(pains(recent.filter((d) => d.day >= weekFrom)));
  const prev = mean(pains(recent.filter((d) => d.day < weekFrom)));
  return avg != null && prev != null && avg - prev >= JOINT_RISE;
}

/** Pure: where a patient stands, most important first. */
export function jointState(
  plan: { status: string; createdDay: string },
  days: JcDay[],
  today: string,
): JointState {
  if (plan.status !== "active") return "ended";
  const from14 = exAddDays(today, -13);
  const from7 = exAddDays(today, -6);
  if (days.some((d) => d.day >= from14 && d.day <= today && d.warnings.length))
    return "warning";
  if (jointRising(days, today)) return "rising";
  const week = days.filter((d) => d.day >= from7 && d.day <= today);
  const noted = week.filter((d) => d.pain != null).length;
  if (!noted) return plan.createdDay > exAddDays(today, -7) ? "new" : "quiet";
  if (plan.createdDay > exAddDays(today, -3) && noted < 3) return "new";
  if (noted >= 3 && week.filter((d) => d.exercised).length < 2)
    return "no_exercise";
  return "steady";
}

/** Pure: a review is due on or before today. */
export function jointReviewDue(reviewDay: string | null, today: string) {
  return reviewDay != null && reviewDay <= today;
}

const REVIEW_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Pure: a review day from input — null clears; otherwise after today and within 180 days. */
export function readReviewDay(raw: unknown, today: string): string | null {
  if (raw == null || raw === "") return null;
  const day = String(raw).trim();
  if (
    !REVIEW_RE.test(day) ||
    Number.isNaN(Date.parse(`${day}T00:00:00Z`)) ||
    new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) !== day
  )
    throw bad("Pick a review date.");
  if (day <= today) throw bad("Pick a review date after today.");
  if (day > exAddDays(today, JOINT_REVIEW_MAX_DAYS))
    throw bad("Pick a review date within 6 months.");
  return day;
}

async function loadPlans(db: PrismaClient, userIds: string[], today: string) {
  if (!userIds.length) return { plans: [], days: new Map<string, JcDay[]>() };
  const plans = await db.jointPlan.findMany({
    where: { userId: { in: userIds } },
  });
  const rows = plans.length
    ? await db.jointDay.findMany({
        where: {
          userId: { in: plans.map((p) => p.userId) },
          day: { gte: exAddDays(today, -27), lte: today },
        },
        orderBy: { day: "desc" },
        select: {
          userId: true,
          day: true,
          pain: true,
          exercised: true,
          flare: true,
          warnings: true,
        },
      })
    : [];
  const days = new Map<string, JcDay[]>();
  for (const r of rows) days.set(r.userId, [...(days.get(r.userId) ?? []), r]);
  return { plans, days };
}

type JPlan = Awaited<ReturnType<typeof loadPlans>>["plans"][number];

/** Pure-ish: the numbers for one plan, shared by the doctor and clinic views. */
function judge(p: JPlan, days: JcDay[], today: string) {
  const state = jointState(
    { status: p.status, createdDay: exIstDay(p.createdAt) },
    days,
    today,
  );
  return {
    state,
    week: jointWeek(days, today),
    reviewDue: p.status === "active" && jointReviewDue(p.reviewDay, today),
  };
}

const flagLabel = new Map<string, string>(
  JT_RED_FLAGS.map((f) => [f.key, f.text]),
);
const areaLabel = new Map<string, string>(
  JT_AREA_LIST.map((a) => [a.key, a.label]),
);

export async function doctorJointCare(
  db: PrismaClient,
  doctorUserId: string,
  now = new Date(),
) {
  const d = await doctorProfileOf(db, doctorUserId);
  const today = exIstDay(now);
  const patients = await patientsOf(db, [d.id], now);
  const startedHere = await db.jointPlan.findMany({
    where: { startedByDoctorId: d.id },
    select: { userId: true },
  });
  const ids = [
    ...new Set([...patients.keys(), ...startedHere.map((p) => p.userId)]),
  ];
  const { plans, days } = await loadPlans(db, ids, today);
  const planIds = plans.map((p) => p.userId);
  const [users, calls, recent] = await Promise.all([
    db.user.findMany({
      where: { id: { in: planIds } },
      select: { id: true, name: true, phone: true },
    }),
    planIds.length
      ? db.jointCall.findMany({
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
  const from14 = exAddDays(today, -13);

  const rows = plans.map((p) => {
    const ds = days.get(p.userId) ?? [];
    const { state, week, reviewDue } = judge(p, ds, today);
    const byDay = new Map(ds.map((r) => [r.day, r]));
    const last14 = Array.from({ length: 14 }, (_, i) => {
      const day = exAddDays(today, i - 13);
      const r = byDay.get(day);
      return {
        day,
        label: dayLabel(day),
        band: jtPainBand(r?.pain),
        pain: r?.pain ?? null,
        exercised: r?.exercised ?? false,
      };
    });
    const warnings = [
      ...new Set(
        ds
          .filter((r) => r.day >= from14)
          .flatMap((r) => r.warnings)
          .filter((w) => flagLabel.has(w)),
      ),
    ];
    const areas = p.areas as JtArea[];
    const c = lastCall.get(p.userId);
    const callDay = c ? exIstDay(c.createdAt) : null;
    return {
      patientUserId: p.userId,
      name: user.get(p.userId)?.name ?? "Patient",
      phone: user.get(p.userId)?.phone ?? null,
      areas,
      areaLabels: areas.map((a) => areaLabel.get(a) ?? a),
      state,
      stateLabel: JOINT_STATE_LABEL[state],
      weight: STATE_WEIGHT[state],
      avgPain: week.avgPain,
      avgBand: week.avgBand,
      avgBandLabel: week.avgBand ? JOINT_BAND_LABEL[week.avgBand] : null,
      prevAvg: week.prevAvg,
      daysNoted: week.daysNoted,
      best: week.best ? { label: week.best.label, pain: week.best.pain } : null,
      worst: week.worst
        ? { label: week.worst.label, pain: week.worst.pain }
        : null,
      exerciseDays: week.exerciseDays,
      flareDays: week.flareDays,
      warnings: warnings.map((w) => ({ key: w, label: flagLabel.get(w)! })),
      last14,
      reviewDay: p.reviewDay,
      reviewLabel: p.reviewDay ? dayLabel(p.reviewDay) : null,
      reviewDue,
      startedByYou: p.startedByDoctorId === d.id,
      lastCall: c
        ? {
            outcome: c.outcome as JointCallOutcome,
            outcomeLabel:
              JOINT_CALL_LABEL[c.outcome as JointCallOutcome] ?? c.outcome,
            note: c.note,
            dayLabel: dayLabel(callDay!),
            byName: callerName.get(c.byUserId) ?? "Team",
            daysAgo: daysBetween(callDay!, today),
          }
        : null,
    };
  });
  const calledRecently = (r: (typeof rows)[number]) =>
    r.lastCall != null &&
    r.lastCall.daysAgo < JOINT_CALL_QUIET_DAYS &&
    r.lastCall.outcome !== "no_answer";
  const active = rows.filter((r) => r.state !== "ended");
  const order = (a: (typeof rows)[number], b: (typeof rows)[number]) =>
    b.weight - a.weight || a.name.localeCompare(b.name);
  const needCall = active
    .filter((r) => r.weight > 1 && !calledRecently(r))
    .sort(order);
  const others = active.filter((r) => !needCall.includes(r)).sort(order);

  const monthStart = `${today.slice(0, 7)}-01`;
  const withPlan = new Set(active.map((r) => r.patientUserId));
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
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const avgs = active
    .map((r) => r.avgPain)
    .filter((x): x is number => x != null);

  return {
    todayLabel: dayLabel(today),
    today,
    reviewMax: exAddDays(today, JOINT_REVIEW_MAX_DAYS),
    reviewMin: exAddDays(today, 1),
    needCall,
    others,
    counts: {
      active: active.length,
      needCall: needCall.length,
      warning: active.filter((r) => r.state === "warning").length,
      rising: active.filter((r) => r.state === "rising").length,
      reviewDue: active.filter((r) => r.reviewDue).length,
      avgPain: one(mean(avgs)),
      avgBand: jtPainBand(avgs.length ? Math.round(mean(avgs)!) : null),
      judged: avgs.length,
      startedByYou: rows.filter((r) => r.startedByYou).length,
      callsMonth: calls.filter((c) => exIstDay(c.createdAt) >= monthStart)
        .length,
    },
    startable,
    areas: JT_AREA_LIST.map((a) => ({ key: a.key, label: a.label })),
    worse: JT_WORSE.map((w) => ({ key: w.key, label: w.text })),
    outcomes: JOINT_CALL_OUTCOMES.map((k) => ({
      key: k,
      label: JOINT_CALL_LABEL[k],
    })),
  };
}

export type DoctorJointCare = Awaited<ReturnType<typeof doctorJointCare>>;

type DoctorJointInput = {
  action?: unknown;
  patientUserId?: unknown;
  areas?: unknown;
  worseWith?: unknown;
  reviewDay?: unknown;
  outcome?: unknown;
  note?: unknown;
};

const text = (raw: unknown, max: number) =>
  typeof raw === "string" && raw.trim() ? raw.trim().slice(0, max) : null;

function pickKeys<T extends string>(
  raw: unknown,
  allowed: readonly T[],
  msg: string,
): T[] {
  if (raw == null) return [];
  if (!Array.isArray(raw)) throw bad(msg);
  for (const x of raw)
    if (!(allowed as readonly unknown[]).includes(x)) throw bad(msg);
  return allowed.filter((a) => raw.includes(a));
}

/**
 * Doctor actions:
 * - `{ action: "start", patientUserId, areas, worseWith?, reviewDay? }`
 * - `{ action: "review", patientUserId, reviewDay }` (null clears it)
 * - `{ action: "call", patientUserId, outcome, note? }`
 */
export async function updateDoctorJointCare(
  db: PrismaClient,
  doctorUserId: string,
  input: DoctorJointInput,
  now = new Date(),
) {
  const d = await doctorProfileOf(db, doctorUserId);
  const today = exIstDay(now);
  const patientUserId = String(input?.patientUserId ?? "");
  const action = String(input?.action ?? "");
  if (!["start", "review", "call"].includes(action))
    throw bad("Unknown action.");
  await seenBy(db, d.id, patientUserId);

  if (action === "start") {
    const existing = await db.jointPlan.findUnique({
      where: { userId: patientUserId },
      select: { status: true },
    });
    if (existing?.status === "active")
      throw bad(
        "This patient already uses Easy joints. Set a review date from the list instead.",
      );
    if (existing?.status === "stopped")
      throw bad("The patient paused this. Ask them to restart it.");
    const areas = pickKeys(input.areas, JT_AREAS, "Check the joints.");
    if (!areas.length) throw bad("Pick at least one joint.");
    const worseWith = pickKeys(
      input.worseWith,
      JT_WORSE.map((w) => w.key),
      "Check what makes it worse.",
    );
    const reviewDay = readReviewDay(input.reviewDay, today);
    const data = {
      areas,
      worseWith,
      status: "active",
      startedByDoctorId: d.id,
      reviewDay,
    };
    await db.jointPlan.upsert({
      where: { userId: patientUserId },
      create: { userId: patientUserId, ...data },
      update: data,
    });
    await notifyUser(
      db,
      {
        userId: patientUserId,
        kind: "health",
        title: `${d.name} started Easy joints for you`,
        body: `Note your pain each day and do the short home exercises for your ${areas
          .map((a) => (areaLabel.get(a) ?? a).toLowerCase())
          .join(
            ", ",
          )}.${reviewDay ? ` Your doctor will review on ${dayLabel(reviewDay)}.` : ""}`,
        href: "/patient/joints",
      },
      { now, push: true },
    );
  } else if (action === "review") {
    const plan = await db.jointPlan.findUnique({
      where: { userId: patientUserId },
      select: { status: true },
    });
    if (!plan || plan.status !== "active")
      throw bad("This patient doesn't use Easy joints yet.");
    if (!("reviewDay" in (input ?? {}))) throw bad("Pick a review date.");
    const reviewDay = readReviewDay(input.reviewDay, today);
    await db.jointPlan.update({
      where: { userId: patientUserId },
      data: { reviewDay },
    });
    if (reviewDay)
      await notifyUser(
        db,
        {
          userId: patientUserId,
          kind: "health",
          title: `Your doctor would like to review your joints on ${dayLabel(reviewDay)}`,
          body: "Please book a visit for that day, or keep it if you already have one. Keep noting your pain until then.",
          href: "/patient/joints",
        },
        { now, push: true },
      );
  } else {
    const plan = await db.jointPlan.findUnique({
      where: { userId: patientUserId },
      select: { id: true },
    });
    if (!plan) throw bad("This patient doesn't use Easy joints yet.");
    const outcome = String(input.outcome ?? "");
    if (!(JOINT_CALL_OUTCOMES as readonly string[]).includes(outcome))
      throw bad("Pick how the call went.");
    await db.jointCall.create({
      data: {
        doctorProfileId: d.id,
        byUserId: doctorUserId,
        patientUserId,
        outcome,
        note: text(input.note, 300),
        createdAt: now,
      },
    });
  }
  return doctorJointCare(db, doctorUserId, now);
}

// ---------------------------------------------------------------------------
// Clinic

/** A ready-made joint and back care camp for the clinic's camps page. */
export const JOINT_CAMP_TEMPLATE = {
  kind: "camp",
  topic: "bones",
  title: "Joint and back care camp",
  summary:
    "Free check for knee, back, neck and shoulder pain, with simple home exercises and posture tips",
  details:
    "Talk to a doctor about joint or back pain that has been bothering you. We check how your joints move, show a few gentle home exercises, share tips for sitting, sleeping and lifting, and help you start Easy joints in the Docbook app to keep track at home. The camp runs for a morning, about 4 hours. Wear loose clothes and bring any X-rays or reports. Family members are welcome.",
  audience:
    "Anyone with knee, back, neck, shoulder or hip pain, and older adults who want to stay active",
} as const;

/** Clinic owner: Easy joints patients across the clinic's doctors, pain, warning signs and reviews per doctor. */
export async function clinicJointCare(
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
    ? await db.jointPlan.findMany({
        where: { startedByDoctorId: { in: docIds } },
        select: { userId: true, startedByDoctorId: true },
      })
    : [];
  const owner = new Map(patients);
  for (const s of startedHere) owner.set(s.userId, s.startedByDoctorId!);
  const { plans, days } = await loadPlans(db, [...owner.keys()], today);
  const monthStart = `${today.slice(0, 7)}-01`;
  const calls = docIds.length
    ? await db.jointCall.findMany({
        where: {
          doctorProfileId: { in: docIds },
          createdAt: { gte: new Date(`${monthStart}T00:00:00+05:30`) },
        },
        select: { doctorProfileId: true, outcome: true },
      })
    : [];

  const stat = (list: JPlan[]) => {
    const rows = list
      .filter((p) => p.status === "active")
      .map((p) => judge(p, days.get(p.userId) ?? [], today));
    const avgs = rows
      .map((r) => r.week.avgPain)
      .filter((x): x is number => x != null);
    const avg = mean(avgs);
    return {
      active: rows.length,
      avgPain: one(avg),
      avgBand: jtPainBand(avg == null ? null : Math.round(avg)),
      judged: avgs.length,
      warning: rows.filter((r) => r.state === "warning").length,
      rising: rows.filter((r) => r.state === "rising").length,
      needHelp: rows.filter((r) => STATE_WEIGHT[r.state] > 1).length,
      steady: rows.filter((r) => r.state === "steady").length,
      reviewDue: rows.filter((r) => r.reviewDue).length,
      exerciseAvg: rows.length
        ? one(mean(rows.map((r) => r.week.exerciseDays)))
        : null,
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
    .filter((p) => p.active > 0 || p.calls > 0)
    .sort((a, b) => b.active - a.active || a.doctor.localeCompare(b.doctor));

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
    byOutcome: JOINT_CALL_OUTCOMES.map((k) => ({
      key: k,
      label: JOINT_CALL_LABEL[k],
      count: calls.filter((c) => c.outcome === k).length,
    })),
    perDoctor,
    camp: JOINT_CAMP_TEMPLATE,
  };
}

export type ClinicJointCare = Awaited<ReturnType<typeof clinicJointCare>>;
