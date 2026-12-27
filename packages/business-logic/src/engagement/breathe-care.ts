import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { dayLabel, daysBetween, exAddDays, exIstDay } from "./exercises";
import { notifyUser } from "./inbox";
import { doctorProfileOf, patientsOf, seenBy } from "./quit-care";
import {
  BREATHE_CONDITIONS,
  BREATHE_INHALERS,
  BREATHE_PREVENTERS,
  BREATHE_RELIEVERS,
  BREATHE_RELIEVER_REVIEW_DAYS,
  BREATHE_TRIGGERS,
  breatheControl,
  breatheWeek,
  setupBreathePlan,
  type BreatheAction,
  type BreatheCondition,
  type BreatheControl,
  type BreatheInhaler,
  type BreatheTrigger,
} from "./breathe";

/**
 * Plan O2: the doctor and clinic side of the breathing companion. A doctor
 * sees their patients with a breathing plan, who had a red day, poor control
 * or heavy reliever use and may need a call, can make a plan for a patient
 * at a visit, review the plan and note how each call went. Clinic owners see
 * how well controlled patients are for each doctor, and can start a
 * breathing camp from a ready-made template.
 */

const bad = (msg: string) =>
  new AuthorizationError("VALIDATION_ERROR", msg, 400);

export const BREATHE_CONDITION_LABEL: Record<BreatheCondition, string> = {
  asthma: "Asthma",
  copd: "COPD",
  other: "Other breathing problem",
};
export const BREATHE_INHALER_LABEL: Record<BreatheInhaler, string> = {
  mdi: "Puffer",
  spacer: "Puffer with spacer",
  dpi: "Powder inhaler",
  nebuliser: "Nebuliser",
};
export const BREATHE_TRIGGER_LABEL: Record<BreatheTrigger, string> = {
  dust: "Dust",
  smoke: "Smoke",
  cold: "Cold air",
  exercise: "Exercise",
  pollen: "Pollen",
  cold_virus: "Cold or flu",
  smells: "Strong smells",
  pets: "Pets",
};
export const BREATHE_CONTROL_LABEL: Record<BreatheControl, string> = {
  well: "Well controlled",
  partly: "Partly controlled",
  poor: "Not well controlled",
};

export const BREATHE_CALL_OUTCOMES = [
  "well",
  "advice",
  "visit",
  "no_answer",
  "message",
] as const;
export type BreatheCallOutcome = (typeof BREATHE_CALL_OUTCOMES)[number];
export const BREATHE_CALL_LABEL: Record<BreatheCallOutcome, string> = {
  well: "Spoke, breathing is fine",
  advice: "Spoke, gave advice on the plan",
  visit: "Asked to come in for a visit",
  no_answer: "No answer",
  message: "Left a message",
};

export type BreatheState =
  "red" | "poor" | "reliever" | "amber" | "quiet" | "steady" | "ended";

export const BREATHE_STATE_LABEL: Record<BreatheState, string> = {
  red: "Red day this week",
  poor: "Not well controlled",
  reliever: "Reliever on 3 or more days",
  amber: "Amber days this week",
  quiet: "No check for 7 days",
  steady: "Steady",
  ended: "Plan stopped",
};

const STATE_WEIGHT: Record<BreatheState, number> = {
  red: 5,
  poor: 4,
  reliever: 3,
  amber: 2,
  quiet: 1,
  steady: 0,
  ended: 0,
};

/** A called patient drops out of "Needs a call" for this many days. */
export const BREATHE_CALL_QUIET_DAYS = 7;
/** A plan is due for a doctor's review after this many days. */
export const BREATHE_REVIEW_DAYS = 180;
/** A monthly check counts for the patient's control this many days. */
const CONTROL_FRESH_DAYS = 60;

type DayRow = {
  day: string;
  zone: string;
  relieverPuffs: number;
  nightWaking: boolean;
  triggers?: string[];
};

/**
 * Pure: how breathing is going. A red day in the last 7 days comes first,
 * then a recent monthly check that says not well controlled, then the
 * reliever on 3 or more days, then 2 or more amber days, then no check for
 * 7 days since the plan began.
 */
export function breatheState(
  plan: { status: string; createdDay: string },
  days: DayRow[],
  control: { score: number; day: string } | null,
  today: string,
): BreatheState {
  if (plan.status !== "active") return "ended";
  const w = breatheWeek(days, today);
  if (w.red > 0) return "red";
  if (
    control &&
    daysBetween(control.day, today) <= CONTROL_FRESH_DAYS &&
    breatheControl(control.score) === "poor"
  )
    return "poor";
  if (w.relieverDays >= BREATHE_RELIEVER_REVIEW_DAYS) return "reliever";
  if (w.amber >= 2) return "amber";
  const last = days.reduce<string | null>(
    (m, d) => (m == null || d.day > m ? d.day : m),
    null,
  );
  if (daysBetween(last ?? plan.createdDay, today) >= 7) return "quiet";
  return "steady";
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);

type Plan = {
  userId: string;
  condition: string;
  reliever: string;
  preventer: string | null;
  preventerDose: string | null;
  inhalers: string[];
  bestPeakFlow: number | null;
  triggers: string[];
  amberNote: string | null;
  redNote: string | null;
  doctorPhone: string | null;
  status: string;
  techniqueDay: string | null;
  techniqueMissed: string[];
  startedByDoctorId: string | null;
  reviewedDay: string | null;
  reviewedByDoctorId: string | null;
  createdAt: Date;
};

/** Plans, their last 30 days and their latest monthly checks for these people. */
async function plansFor(db: PrismaClient, userIds: string[], today: string) {
  if (!userIds.length)
    return {
      plans: [] as Plan[],
      days: new Map<string, DayRow[]>(),
      controls: new Map<string, { score: number; day: string }>(),
    };
  const plans = await db.breathePlan.findMany({
    where: { userId: { in: userIds } },
    select: {
      userId: true,
      condition: true,
      reliever: true,
      preventer: true,
      preventerDose: true,
      inhalers: true,
      bestPeakFlow: true,
      triggers: true,
      amberNote: true,
      redNote: true,
      doctorPhone: true,
      status: true,
      techniqueDay: true,
      techniqueMissed: true,
      startedByDoctorId: true,
      reviewedDay: true,
      reviewedByDoctorId: true,
      createdAt: true,
    },
  });
  const ids = plans.map((p) => p.userId);
  const [rows, checks] = ids.length
    ? await Promise.all([
        db.breatheDay.findMany({
          where: { userId: { in: ids }, day: { gte: exAddDays(today, -29) } },
          select: {
            userId: true,
            day: true,
            zone: true,
            relieverPuffs: true,
            nightWaking: true,
            triggers: true,
          },
        }),
        db.breatheControlCheck.findMany({
          where: { userId: { in: ids } },
          orderBy: { day: "desc" },
          select: { userId: true, score: true, day: true },
        }),
      ])
    : [[], []];
  const days = new Map<string, DayRow[]>();
  for (const r of rows) {
    const l = days.get(r.userId) ?? [];
    l.push(r);
    days.set(r.userId, l);
  }
  const controls = new Map<string, { score: number; day: string }>();
  for (const c of checks)
    if (!controls.has(c.userId)) controls.set(c.userId, c);
  return { plans, days, controls };
}

/** Pure: whether a plan is due for a doctor's review. */
export function breatheReviewDue(
  plan: { reviewedDay: string | null; createdAt: Date },
  today: string,
) {
  return (
    daysBetween(plan.reviewedDay ?? exIstDay(plan.createdAt), today) >=
    BREATHE_REVIEW_DAYS
  );
}

type CallRow = {
  outcome: BreatheCallOutcome;
  outcomeLabel: string;
  note: string | null;
  dayLabel: string;
  byName: string;
  daysAgo: number;
};

/** Doctor: patients with a breathing plan, who may need a call, recent patients to make a plan with, and the form lists. */
export async function doctorBreatheCare(
  db: PrismaClient,
  doctorUserId: string,
  now = new Date(),
) {
  const d = await doctorProfileOf(db, doctorUserId);
  const today = exIstDay(now);
  const patients = await patientsOf(db, [d.id], now);
  const startedHere = await db.breathePlan.findMany({
    where: { startedByDoctorId: d.id },
    select: { userId: true },
  });
  const ids = [
    ...new Set([...patients.keys(), ...startedHere.map((p) => p.userId)]),
  ];
  const { plans, days, controls } = await plansFor(db, ids, today);
  const planIds = plans.map((p) => p.userId);
  const [users, calls, recent] = await Promise.all([
    db.user.findMany({
      where: { id: { in: planIds } },
      select: { id: true, name: true, phone: true },
    }),
    planIds.length
      ? db.breatheCall.findMany({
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
    const control = controls.get(p.userId) ?? null;
    const state = breatheState(
      { status: p.status, createdDay: exIstDay(p.createdAt) },
      ds,
      control,
      today,
    );
    const week = breatheWeek(ds, today);
    const byDay = new Map(ds.map((x) => [x.day, x]));
    const last14 = Array.from({ length: 14 }, (_, i) => {
      const day = exAddDays(today, i - 13);
      const r = byDay.get(day);
      return { day, label: dayLabel(day), zone: r?.zone ?? null };
    });
    const lastRed = ds
      .filter((x) => x.zone === "red")
      .sort((a, b) => b.day.localeCompare(a.day))[0];
    const trig = new Map<string, number>();
    for (const x of ds)
      for (const t of x.triggers ?? []) trig.set(t, (trig.get(t) ?? 0) + 1);
    const c = lastCall.get(p.userId);
    const callDay = c ? exIstDay(c.createdAt) : null;
    const call: CallRow | null = c
      ? {
          outcome: c.outcome as BreatheCallOutcome,
          outcomeLabel:
            BREATHE_CALL_LABEL[c.outcome as BreatheCallOutcome] ?? c.outcome,
          note: c.note,
          dayLabel: dayLabel(callDay!),
          byName: callerName.get(c.byUserId) ?? "Team",
          daysAgo: daysBetween(callDay!, today),
        }
      : null;
    const level = control ? breatheControl(control.score) : null;
    return {
      patientUserId: p.userId,
      name: user.get(p.userId)?.name ?? "Patient",
      phone: user.get(p.userId)?.phone ?? null,
      condition: p.condition,
      conditionLabel:
        BREATHE_CONDITION_LABEL[p.condition as BreatheCondition] ?? p.condition,
      reliever: p.reliever,
      preventer: p.preventer,
      preventerDose: p.preventerDose,
      inhalers: p.inhalers.map(
        (x) => BREATHE_INHALER_LABEL[x as BreatheInhaler] ?? x,
      ),
      bestPeakFlow: p.bestPeakFlow,
      amberNote: p.amberNote,
      redNote: p.redNote,
      doctorPhone: p.doctorPhone,
      state,
      stateLabel: BREATHE_STATE_LABEL[state],
      weight: STATE_WEIGHT[state],
      week,
      last14,
      lastRedLabel: lastRed ? dayLabel(lastRed.day) : null,
      topTriggers: [...trig.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([k, n]) => ({
          key: k,
          label: BREATHE_TRIGGER_LABEL[k as BreatheTrigger] ?? k,
          days: n,
        })),
      control: control
        ? {
            score: control.score,
            level: level!,
            label: BREATHE_CONTROL_LABEL[level!],
            dayLabel: dayLabel(control.day),
          }
        : null,
      techniqueMissed: p.techniqueMissed.length,
      techniqueLabel: p.techniqueDay ? dayLabel(p.techniqueDay) : null,
      startedByYou: p.startedByDoctorId === d.id,
      reviewedLabel: p.reviewedDay ? dayLabel(p.reviewedDay) : null,
      reviewDue: p.status === "active" && breatheReviewDue(p, today),
      lastCall: call,
    };
  });
  const calledRecently = (r: (typeof rows)[number]) =>
    r.lastCall != null &&
    r.lastCall.daysAgo < BREATHE_CALL_QUIET_DAYS &&
    r.lastCall.outcome !== "no_answer";
  const active = rows.filter((r) => r.state !== "ended");
  const needCall = active
    .filter((r) => r.weight > 1 && !calledRecently(r))
    .sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name));
  const others = active
    .filter((r) => !needCall.includes(r))
    .sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name));

  const checked = active.filter((r) => r.control);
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

  return {
    todayLabel: dayLabel(today),
    needCall,
    others,
    counts: {
      active: active.length,
      steady: active.filter((r) => r.state === "steady").length,
      needCall: needCall.length,
      redWeek: active.filter((r) => r.week.red > 0).length,
      reviewDue: active.filter((r) => r.reviewDue).length,
      startedByYou: rows.filter((r) => r.startedByYou).length,
      callsMonth: calls.filter((c) => exIstDay(c.createdAt) >= monthStart)
        .length,
      wellControlled: pct(
        checked.filter((r) => r.control!.level === "well").length,
        checked.length,
      ),
      checked: checked.length,
    },
    startable,
    conditions: BREATHE_CONDITIONS.map((k) => ({
      key: k,
      label: BREATHE_CONDITION_LABEL[k],
    })),
    inhalers: BREATHE_INHALERS.map((k) => ({
      key: k,
      label: BREATHE_INHALER_LABEL[k],
    })),
    triggers: BREATHE_TRIGGERS.map((k) => ({
      key: k,
      label: BREATHE_TRIGGER_LABEL[k],
    })),
    relievers: BREATHE_RELIEVERS,
    preventers: BREATHE_PREVENTERS,
    outcomes: BREATHE_CALL_OUTCOMES.map((k) => ({
      key: k,
      label: BREATHE_CALL_LABEL[k],
    })),
  };
}

export type DoctorBreatheCare = Awaited<ReturnType<typeof doctorBreatheCare>>;

type DoctorBreatheInput = BreatheAction & {
  patientUserId?: unknown;
  outcome?: unknown;
};

const text = (raw: unknown, max: number) =>
  typeof raw === "string" && raw.trim() ? raw.trim().slice(0, max) : null;

/**
 * Doctor actions:
 * - `{ action: "start", patientUserId, condition, reliever, inhalers, preventer?, preventerDose?, bestPeakFlow?, triggers?, amberNote?, redNote?, doctorPhone? }`
 * - `{ action: "review", patientUserId, preventer?, preventerDose?, bestPeakFlow?, amberNote?, redNote?, doctorPhone? }`
 * - `{ action: "call", patientUserId, outcome, note? }`
 */
export async function updateDoctorBreatheCare(
  db: PrismaClient,
  doctorUserId: string,
  input: DoctorBreatheInput,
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
    const existing = await db.breathePlan.findUnique({
      where: { userId: patientUserId },
      select: { status: true },
    });
    if (existing?.status === "ended")
      throw bad("The patient ended this. Ask them to start it again.");
    if (existing?.status === "active")
      throw bad(
        "This patient already has a breathing plan. Review it from the list instead.",
      );
    await setupBreathePlan(db, patientUserId, input);
    await db.breathePlan.update({
      where: { userId: patientUserId },
      data: {
        startedByDoctorId: d.id,
        reviewedDay: today,
        reviewedByDoctorId: d.id,
      },
    });
    await notifyUser(
      db,
      {
        userId: patientUserId,
        kind: "health",
        title: `${d.name} made a breathing plan with you`,
        body: "See what to do on green, amber and red days, note your breathing each day and check your inhaler technique.",
        href: "/patient/breathe",
      },
      { now, push: true },
    );
  } else if (action === "review") {
    const plan = await db.breathePlan.findUnique({
      where: { userId: patientUserId },
    });
    if (!plan || plan.status !== "active")
      throw bad("This patient has no breathing plan to review.");
    // Only the fields sent change; the rest of the plan stays as it is.
    await setupBreathePlan(db, patientUserId, {
      condition: plan.condition,
      reliever: plan.reliever,
      inhalers: plan.inhalers,
      triggers: plan.triggers,
      preventer: "preventer" in input ? input.preventer : plan.preventer,
      preventerDose:
        "preventerDose" in input ? input.preventerDose : plan.preventerDose,
      bestPeakFlow:
        "bestPeakFlow" in input ? input.bestPeakFlow : plan.bestPeakFlow,
      amberNote: "amberNote" in input ? input.amberNote : plan.amberNote,
      redNote: "redNote" in input ? input.redNote : plan.redNote,
      doctorPhone:
        "doctorPhone" in input ? input.doctorPhone : plan.doctorPhone,
    });
    await db.breathePlan.update({
      where: { userId: patientUserId },
      data: { reviewedDay: today, reviewedByDoctorId: d.id },
    });
    await notifyUser(
      db,
      {
        userId: patientUserId,
        kind: "health",
        title: `${d.name} reviewed your breathing plan`,
        body: "Open your plan to see what to do on green, amber and red days.",
        href: "/patient/breathe",
      },
      { now, push: true },
    );
  } else {
    const outcome = String(input.outcome ?? "");
    if (!(BREATHE_CALL_OUTCOMES as readonly string[]).includes(outcome))
      throw bad("Pick how the call went.");
    await db.breatheCall.create({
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
  return doctorBreatheCare(db, doctorUserId, now);
}

// ---------------------------------------------------------------------------
// Clinic

/** A ready-made breathing camp for the clinic's camps page. */
export const BREATHE_CAMP_TEMPLATE = {
  kind: "camp",
  topic: "breathing",
  title: "Breathing check camp",
  summary:
    "Free help for asthma, COPD and long coughs: a peak flow test, an inhaler check and a written action plan",
  details:
    "Meet a doctor about wheeze, breathlessness or a cough that won't go away. We measure your peak flow, watch how you use your inhaler and show the right steps, and make a simple green, amber and red action plan with you in the DoctorX app. Bring your inhalers and any old prescriptions. Family members are welcome.",
  audience:
    "Anyone with asthma, COPD, wheeze or a long cough, and their family",
} as const;

/** Clinic owner: patients with a breathing plan across the clinic's doctors, control and red days per doctor. */
export async function clinicBreatheCare(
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
    ? await db.breathePlan.findMany({
        where: { startedByDoctorId: { in: docIds } },
        select: { userId: true, startedByDoctorId: true },
      })
    : [];
  const owner = new Map(patients);
  for (const s of startedHere) owner.set(s.userId, s.startedByDoctorId!);
  const { plans, days, controls } = await plansFor(
    db,
    [...owner.keys()],
    today,
  );
  const monthStart = `${today.slice(0, 7)}-01`;
  const calls = docIds.length
    ? await db.breatheCall.findMany({
        where: {
          doctorProfileId: { in: docIds },
          createdAt: { gte: new Date(`${monthStart}T00:00:00+05:30`) },
        },
        select: { doctorProfileId: true, outcome: true },
      })
    : [];

  const stat = (list: Plan[]) => {
    const rows = list
      .filter((p) => p.status === "active")
      .map((p) => {
        const ds = days.get(p.userId) ?? [];
        const control = controls.get(p.userId) ?? null;
        return {
          state: breatheState(
            { status: p.status, createdDay: exIstDay(p.createdAt) },
            ds,
            control,
            today,
          ),
          week: breatheWeek(ds, today),
          level: control ? breatheControl(control.score) : null,
          reviewDue: breatheReviewDue(p, today),
          condition: p.condition,
        };
      });
    const checked = rows.filter((r) => r.level);
    const well = checked.filter((r) => r.level === "well").length;
    return {
      active: rows.length,
      asthma: rows.filter((r) => r.condition === "asthma").length,
      copd: rows.filter((r) => r.condition === "copd").length,
      steady: rows.filter((r) => r.state === "steady").length,
      needHelp: rows.filter((r) => STATE_WEIGHT[r.state] > 1).length,
      redWeek: rows.filter((r) => r.week.red > 0).length,
      reviewDue: rows.filter((r) => r.reviewDue).length,
      checked: checked.length,
      well,
      partly: checked.filter((r) => r.level === "partly").length,
      poor: checked.filter((r) => r.level === "poor").length,
      wellRate: pct(well, checked.length),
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
    byOutcome: BREATHE_CALL_OUTCOMES.map((k) => ({
      key: k,
      label: BREATHE_CALL_LABEL[k],
      count: calls.filter((c) => c.outcome === k).length,
    })),
    perDoctor,
    camp: BREATHE_CAMP_TEMPLATE,
  };
}

export type ClinicBreatheCare = Awaited<ReturnType<typeof clinicBreatheCare>>;
