import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { dayLabel, daysBetween, exAddDays, exIstDay } from "./exercises";
import { notifyUser } from "./inbox";
import { doctorProfileOf, patientsOf, seenBy } from "./quit-care";
import {
  HBA1C_EVERY_DAYS,
  SUGAR_CONDITIONS,
  SUGAR_DEFAULT_TARGETS,
  SUGAR_TARGET_LIMITS,
  rateReadings,
  readTargets,
  worstLevel,
  type SgLevel,
  type SugarCondition,
  type SugarReading,
  type SugarTargets,
} from "./sugar";

/**
 * Plan Q2: the doctor and clinic side of Steady sugar. A doctor sees their
 * patients using it: low sugars, very high readings, readings mostly out of
 * range and patients gone quiet come first. They can start Steady sugar for
 * a patient at a visit, set personal targets, and note how each call went.
 * Clinic owners see control per doctor, overdue HbA1c tests, and can start a
 * diabetes camp from a ready-made template.
 */

const bad = (msg: string) =>
  new AuthorizationError("VALIDATION_ERROR", msg, 400);

export const SUGAR_CONDITION_LABEL: Record<SugarCondition, string> = {
  diabetes: "Diabetes",
  bp: "Blood pressure",
};

export const SUGAR_LEVEL_LABEL: Record<SgLevel, string> = {
  in: "In range",
  high: "A bit high",
  low: "Low",
  check: "Please check",
};

export const SUGAR_CALL_OUTCOMES = [
  "well",
  "advice",
  "medicine",
  "visit",
  "no_answer",
  "message",
] as const;
export type SugarCallOutcome = (typeof SUGAR_CALL_OUTCOMES)[number];
export const SUGAR_CALL_LABEL: Record<SugarCallOutcome, string> = {
  well: "Spoke, doing well",
  advice: "Gave advice on food, activity or readings",
  medicine: "Changed a medicine",
  visit: "Asked to come in",
  no_answer: "No answer",
  message: "Left a message",
};

export type SugarState =
  "low" | "very_high" | "out_of_range" | "quiet" | "steady" | "new" | "ended";
export const SUGAR_STATE_LABEL: Record<SugarState, string> = {
  low: "Low sugar in the last 2 weeks",
  very_high: "Very high reading in the last 2 weeks",
  out_of_range: "Mostly out of range",
  quiet: "No readings this week",
  steady: "Steady",
  new: "Just started",
  ended: "Paused",
};
const STATE_WEIGHT: Record<SugarState, number> = {
  low: 5,
  very_high: 4,
  out_of_range: 3,
  quiet: 2,
  new: 1,
  steady: 0,
  ended: -1,
};

/** A patient called in this many days isn't asked for again (unless there was no answer). */
export const SUGAR_CALL_QUIET_DAYS = 7;
/** Readings in range on at least this share of readings counts as controlled. */
export const SUGAR_CONTROLLED_PCT = 70;
/** At least this many readings in 14 days are needed to judge control. */
export const SUGAR_MIN_READINGS = 3;

type Rated = ReturnType<typeof rateReadings>[number];

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);

/** Pure: share in range over the last 14 days for one type, or null when too few readings. */
export function rangeShare(
  rated: Rated[],
  type: "sugar" | "bp",
  today: string,
) {
  const from = exAddDays(today, -13);
  const rs = rated.filter(
    (r) => r.type === type && r.day >= from && r.day <= today,
  );
  if (rs.length < SUGAR_MIN_READINGS) return { count: rs.length, pct: null };
  return {
    count: rs.length,
    pct: pct(rs.filter((r) => r.level === "in").length, rs.length),
  };
}

/** Pure: where a patient stands, most important first. */
export function sugarState(
  plan: { status: string; createdDay: string; conditions: string[] },
  rated: Rated[],
  today: string,
): SugarState {
  if (plan.status !== "active") return "ended";
  const from = exAddDays(today, -13);
  const recent = rated.filter((r) => r.day >= from && r.day <= today);
  if (recent.some((r) => r.type === "sugar" && r.level === "low")) return "low";
  if (recent.some((r) => r.level === "check")) return "very_high";
  for (const type of ["sugar", "bp"] as const) {
    if (!plan.conditions.includes(type === "sugar" ? "diabetes" : "bp"))
      continue;
    const share = rangeShare(rated, type, today).pct;
    if (share != null && share < 50) return "out_of_range";
  }
  const week = rated.filter((r) => r.day >= exAddDays(today, -6));
  if (!week.length)
    return plan.createdDay > exAddDays(today, -7) ? "new" : "quiet";
  return "steady";
}

type Plan = Awaited<ReturnType<typeof loadPlans>>["plans"][number];

async function loadPlans(db: PrismaClient, userIds: string[], today: string) {
  if (!userIds.length)
    return {
      plans: [],
      readings: new Map<string, Rated[]>(),
      a1c: new Map<string, { value: number; day: string }>(),
      foot: new Map<string, { day: string; result: string }>(),
    };
  const plans = await db.sugarPlan.findMany({
    where: { userId: { in: userIds } },
  });
  const ids = plans.map((p) => p.userId);
  const from = new Date(`${exAddDays(today, -29)}T00:00:00+05:30`);
  const [rows, a1cs, feet] = ids.length
    ? await Promise.all([
        db.vitalReading.findMany({
          where: {
            ownerUserId: { in: ids },
            familyMemberId: null,
            type: { in: ["sugar", "bp"] },
            takenAt: { gte: from },
          },
          orderBy: { takenAt: "desc" },
          select: {
            id: true,
            ownerUserId: true,
            type: true,
            value: true,
            value2: true,
            context: true,
            takenAt: true,
          },
        }),
        db.labValue.findMany({
          where: {
            ownerUserId: { in: ids },
            familyMemberId: null,
            test: "hba1c",
          },
          orderBy: { takenOn: "desc" },
          select: { ownerUserId: true, value: true, takenOn: true },
        }),
        db.sugarCheck.findMany({
          where: { userId: { in: ids }, kind: "foot" },
          orderBy: { day: "desc" },
          select: { userId: true, day: true, result: true },
        }),
      ])
    : [[], [], []];
  const planOf = new Map(plans.map((p) => [p.userId, p]));
  const readings = new Map<string, Rated[]>();
  const byUser = new Map<string, SugarReading[]>();
  for (const r of rows)
    byUser.set(r.ownerUserId, [
      ...(byUser.get(r.ownerUserId) ?? []),
      r as SugarReading,
    ]);
  for (const [u, rs] of byUser)
    readings.set(u, rateReadings(rs, targetsOf(planOf.get(u)!)));
  const a1c = new Map<string, { value: number; day: string }>();
  for (const a of a1cs)
    if (!a1c.has(a.ownerUserId))
      a1c.set(a.ownerUserId, {
        value: a.value,
        day: a.takenOn.toISOString().slice(0, 10),
      });
  const foot = new Map<string, { day: string; result: string }>();
  for (const f of feet) if (!foot.has(f.userId)) foot.set(f.userId, f);
  return { plans, readings, a1c, foot };
}

function targetsOf(p: SugarTargets): SugarTargets {
  return {
    fastingLow: p.fastingLow,
    fastingHigh: p.fastingHigh,
    afterMealHigh: p.afterMealHigh,
    sysHigh: p.sysHigh,
    diaHigh: p.diaHigh,
  };
}

/** Pure: whether HbA1c is due for a diabetes plan. */
export function a1cDue(lastDay: string | null, today: string) {
  return !lastDay || exAddDays(lastDay, HBA1C_EVERY_DAYS) <= today;
}

type CallRow = {
  outcome: SugarCallOutcome;
  outcomeLabel: string;
  note: string | null;
  dayLabel: string;
  byName: string;
  daysAgo: number;
};

const istTime = (d: Date) =>
  new Date(d.getTime() + 5.5 * 3_600_000).toISOString().slice(11, 16);

export async function doctorSugarCare(
  db: PrismaClient,
  doctorUserId: string,
  now = new Date(),
) {
  const d = await doctorProfileOf(db, doctorUserId);
  const today = exIstDay(now);
  const patients = await patientsOf(db, [d.id], now);
  const startedHere = await db.sugarPlan.findMany({
    where: { startedByDoctorId: d.id },
    select: { userId: true },
  });
  const ids = [
    ...new Set([...patients.keys(), ...startedHere.map((p) => p.userId)]),
  ];
  const { plans, readings, a1c, foot } = await loadPlans(db, ids, today);
  const planIds = plans.map((p) => p.userId);
  const [users, calls, recent] = await Promise.all([
    db.user.findMany({
      where: { id: { in: planIds } },
      select: { id: true, name: true, phone: true },
    }),
    planIds.length
      ? db.sugarCall.findMany({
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
    const rated = readings.get(p.userId) ?? [];
    const conditions = p.conditions as SugarCondition[];
    const state = sugarState(
      { status: p.status, createdDay: exIstDay(p.createdAt), conditions },
      rated,
      today,
    );
    const byDay = new Map<string, Rated[]>();
    for (const r of rated) byDay.set(r.day, [...(byDay.get(r.day) ?? []), r]);
    const last14 = Array.from({ length: 14 }, (_, i) => {
      const day = exAddDays(today, i - 13);
      return {
        day,
        label: dayLabel(day),
        level: worstLevel((byDay.get(day) ?? []).map((r) => r.level)),
      };
    });
    const latest = (type: "sugar" | "bp") => {
      const r = rated.find((x) => x.type === type);
      return r
        ? {
            value: r.value,
            value2: r.value2,
            context: r.context,
            level: r.level,
            levelLabel: SUGAR_LEVEL_LABEL[r.level],
            dayLabel: dayLabel(r.day),
            time: istTime(r.takenAt),
          }
        : null;
    };
    const a = a1c.get(p.userId) ?? null;
    const f = foot.get(p.userId) ?? null;
    const c = lastCall.get(p.userId);
    const callDay = c ? exIstDay(c.createdAt) : null;
    const call: CallRow | null = c
      ? {
          outcome: c.outcome as SugarCallOutcome,
          outcomeLabel:
            SUGAR_CALL_LABEL[c.outcome as SugarCallOutcome] ?? c.outcome,
          note: c.note,
          dayLabel: dayLabel(callDay!),
          byName: callerName.get(c.byUserId) ?? "Team",
          daysAgo: daysBetween(callDay!, today),
        }
      : null;
    const from = exAddDays(today, -13);
    return {
      patientUserId: p.userId,
      name: user.get(p.userId)?.name ?? "Patient",
      phone: user.get(p.userId)?.phone ?? null,
      conditions,
      conditionLabels: conditions.map((x) => SUGAR_CONDITION_LABEL[x] ?? x),
      lowRisk: p.lowRisk,
      targets: targetsOf(p),
      targetsByYou: p.targetsByDoctorId === d.id,
      targetsByDoctor: p.targetsByDoctorId != null,
      state,
      stateLabel: SUGAR_STATE_LABEL[state],
      weight: STATE_WEIGHT[state],
      sugar14: rangeShare(rated, "sugar", today),
      bp14: rangeShare(rated, "bp", today),
      lows14: rated.filter(
        (r) => r.type === "sugar" && r.level === "low" && r.day >= from,
      ).length,
      last14,
      lastSugar: latest("sugar"),
      lastBp: latest("bp"),
      hba1c: a ? { value: a.value, dayLabel: dayLabel(a.day) } : null,
      a1cDue:
        p.status === "active" &&
        conditions.includes("diabetes") &&
        a1cDue(a?.day ?? null, today),
      footConcern: f?.result === "concern" ? dayLabel(f.day) : null,
      startedByYou: p.startedByDoctorId === d.id,
      lastCall: call,
    };
  });
  const calledRecently = (r: (typeof rows)[number]) =>
    r.lastCall != null &&
    r.lastCall.daysAgo < SUGAR_CALL_QUIET_DAYS &&
    r.lastCall.outcome !== "no_answer";
  const active = rows.filter((r) => r.state !== "ended");
  const needCall = active
    .filter((r) => r.weight > 1 && !calledRecently(r))
    .sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name));
  const others = active
    .filter((r) => !needCall.includes(r))
    .sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name));

  const judged = active.filter(
    (r) =>
      (r.conditions.includes("diabetes") && r.sugar14.pct != null) ||
      (r.conditions.includes("bp") && r.bp14.pct != null),
  );
  const controlled = judged.filter(
    (r) =>
      (!r.conditions.includes("diabetes") ||
        (r.sugar14.pct ?? 100) >= SUGAR_CONTROLLED_PCT) &&
      (!r.conditions.includes("bp") ||
        (r.bp14.pct ?? 100) >= SUGAR_CONTROLLED_PCT),
  );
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
      diabetes: active.filter((r) => r.conditions.includes("diabetes")).length,
      bp: active.filter((r) => r.conditions.includes("bp")).length,
      steady: active.filter((r) => r.state === "steady").length,
      needCall: needCall.length,
      lows: active.filter((r) => r.lows14 > 0).length,
      a1cDue: active.filter((r) => r.a1cDue).length,
      controlledRate: pct(controlled.length, judged.length),
      judged: judged.length,
      startedByYou: rows.filter((r) => r.startedByYou).length,
      callsMonth: calls.filter((c) => exIstDay(c.createdAt) >= monthStart)
        .length,
    },
    startable,
    conditions: SUGAR_CONDITIONS.map((k) => ({
      key: k,
      label: SUGAR_CONDITION_LABEL[k],
    })),
    defaults: SUGAR_DEFAULT_TARGETS,
    targetLimits: SUGAR_TARGET_LIMITS,
    outcomes: SUGAR_CALL_OUTCOMES.map((k) => ({
      key: k,
      label: SUGAR_CALL_LABEL[k],
    })),
  };
}

export type DoctorSugarCare = Awaited<ReturnType<typeof doctorSugarCare>>;

type DoctorSugarInput = {
  action?: unknown;
  patientUserId?: unknown;
  conditions?: unknown;
  lowRisk?: unknown;
  targets?: unknown;
  outcome?: unknown;
  note?: unknown;
};

const text = (raw: unknown, max: number) =>
  typeof raw === "string" && raw.trim() ? raw.trim().slice(0, max) : null;

/**
 * Doctor actions:
 * - `{ action: "start", patientUserId, conditions, lowRisk?, targets? }`
 * - `{ action: "targets", patientUserId, targets }`
 * - `{ action: "call", patientUserId, outcome, note? }`
 */
export async function updateDoctorSugarCare(
  db: PrismaClient,
  doctorUserId: string,
  input: DoctorSugarInput,
  now = new Date(),
) {
  const d = await doctorProfileOf(db, doctorUserId);
  const patientUserId = String(input?.patientUserId ?? "");
  const action = String(input?.action ?? "");
  if (!["start", "targets", "call"].includes(action))
    throw bad("Unknown action.");
  await seenBy(db, d.id, patientUserId);

  if (action === "start") {
    const existing = await db.sugarPlan.findUnique({
      where: { userId: patientUserId },
      select: { status: true },
    });
    if (existing?.status === "active")
      throw bad(
        "This patient already uses Steady sugar. Set targets from the list instead.",
      );
    if (existing?.status === "stopped")
      throw bad("The patient paused this. Ask them to restart it.");
    const raw = Array.isArray(input.conditions) ? input.conditions : [];
    const conditions = SUGAR_CONDITIONS.filter((c) => raw.includes(c));
    if (!conditions.length) throw bad("Pick diabetes, BP or both.");
    const hasTargets =
      input.targets != null &&
      typeof input.targets === "object" &&
      Object.values(input.targets as object).some((v) => v != null && v !== "");
    const t = hasTargets
      ? readTargets(
          input.targets as Record<string, unknown>,
          SUGAR_DEFAULT_TARGETS,
        )
      : SUGAR_DEFAULT_TARGETS;
    const data = {
      conditions,
      lowRisk: input.lowRisk === true,
      status: "active",
      startedByDoctorId: d.id,
      ...t,
      targetsByDoctorId: hasTargets ? d.id : null,
    };
    await db.sugarPlan.upsert({
      where: { userId: patientUserId },
      create: { userId: patientUserId, ...data },
      update: data,
    });
    await notifyUser(
      db,
      {
        userId: patientUserId,
        kind: "health",
        title: `${d.name} started Steady sugar for you`,
        body: "Log your sugar and BP readings and see how each one sits against your targets.",
        href: "/patient/sugar",
      },
      { now, push: true },
    );
  } else if (action === "targets") {
    const plan = await db.sugarPlan.findUnique({
      where: { userId: patientUserId },
    });
    if (!plan || plan.status !== "active")
      throw bad("This patient doesn't use Steady sugar yet.");
    // Only the doctor who started or last set the targets, or one who has seen the patient, may change them.
    if (plan.startedByDoctorId !== d.id && plan.targetsByDoctorId !== d.id) {
      const visit = await db.appointment.findFirst({
        where: {
          doctorProfileId: d.id,
          patientUserId,
          familyMemberId: null,
          status: "COMPLETED",
        },
        select: { id: true },
      });
      if (!visit)
        throw new AuthorizationError(
          "FORBIDDEN",
          "Only a doctor who has seen this patient can set their targets.",
          403,
        );
    }
    const t = readTargets(
      (input.targets ?? {}) as Record<string, unknown>,
      targetsOf(plan),
    );
    await db.sugarPlan.update({
      where: { userId: patientUserId },
      data: { ...t, targetsByDoctorId: d.id },
    });
    await notifyUser(
      db,
      {
        userId: patientUserId,
        kind: "health",
        title: `${d.name} set your sugar and BP targets`,
        body: "Your readings now show against the targets your doctor chose for you.",
        href: "/patient/sugar",
      },
      { now, push: true },
    );
  } else {
    const outcome = String(input.outcome ?? "");
    if (!(SUGAR_CALL_OUTCOMES as readonly string[]).includes(outcome))
      throw bad("Pick how the call went.");
    await db.sugarCall.create({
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
  return doctorSugarCare(db, doctorUserId, now);
}

// ---------------------------------------------------------------------------
// Clinic

/** A ready-made diabetes and BP camp for the clinic's camps page. */
export const SUGAR_CAMP_TEMPLATE = {
  kind: "camp",
  topic: "diabetes",
  title: "Sugar and BP check camp",
  summary:
    "Free sugar and blood pressure checks, a foot check and simple food advice for diabetes and high BP",
  details:
    "Get your sugar and blood pressure checked and talk to a doctor about what the numbers mean for you. We look at your feet, explain when to test HbA1c and your eyes, share simple food swaps, and help you start Steady sugar in the Docbook app to keep track at home. Bring your medicines and any recent reports. Family members are welcome.",
  audience:
    "Anyone with diabetes or high blood pressure, or a family history of them",
} as const;

/** Clinic owner: Steady sugar patients across the clinic's doctors, control and overdue HbA1c per doctor. */
export async function clinicSugarCare(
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
    ? await db.sugarPlan.findMany({
        where: { startedByDoctorId: { in: docIds } },
        select: { userId: true, startedByDoctorId: true },
      })
    : [];
  const owner = new Map(patients);
  for (const s of startedHere) owner.set(s.userId, s.startedByDoctorId!);
  const { plans, readings, a1c } = await loadPlans(
    db,
    [...owner.keys()],
    today,
  );
  const monthStart = `${today.slice(0, 7)}-01`;
  const calls = docIds.length
    ? await db.sugarCall.findMany({
        where: {
          doctorProfileId: { in: docIds },
          createdAt: { gte: new Date(`${monthStart}T00:00:00+05:30`) },
        },
        select: { doctorProfileId: true, outcome: true },
      })
    : [];
  const sixMonths = exAddDays(today, -183);

  const stat = (list: Plan[]) => {
    const rows = list
      .filter((p) => p.status === "active")
      .map((p) => {
        const rated = readings.get(p.userId) ?? [];
        const conditions = p.conditions as SugarCondition[];
        const a = a1c.get(p.userId) ?? null;
        return {
          conditions,
          state: sugarState(
            { status: p.status, createdDay: exIstDay(p.createdAt), conditions },
            rated,
            today,
          ),
          sugar: conditions.includes("diabetes")
            ? rangeShare(rated, "sugar", today).pct
            : null,
          bp: conditions.includes("bp")
            ? rangeShare(rated, "bp", today).pct
            : null,
          lows: rated.some(
            (r) =>
              r.type === "sugar" &&
              r.level === "low" &&
              r.day >= exAddDays(today, -13),
          ),
          a1c: a && a.day >= sixMonths ? a.value : null,
          a1cDue:
            conditions.includes("diabetes") && a1cDue(a?.day ?? null, today),
        };
      });
    const sugarJudged = rows.filter((r) => r.sugar != null);
    const bpJudged = rows.filter((r) => r.bp != null);
    const a1cs = rows.map((r) => r.a1c).filter((x): x is number => x != null);
    return {
      active: rows.length,
      diabetes: rows.filter((r) => r.conditions.includes("diabetes")).length,
      bp: rows.filter((r) => r.conditions.includes("bp")).length,
      steady: rows.filter((r) => r.state === "steady").length,
      needHelp: rows.filter((r) => STATE_WEIGHT[r.state] > 1).length,
      lows: rows.filter((r) => r.lows).length,
      sugarControlled: pct(
        sugarJudged.filter((r) => r.sugar! >= SUGAR_CONTROLLED_PCT).length,
        sugarJudged.length,
      ),
      sugarJudged: sugarJudged.length,
      bpControlled: pct(
        bpJudged.filter((r) => r.bp! >= SUGAR_CONTROLLED_PCT).length,
        bpJudged.length,
      ),
      bpJudged: bpJudged.length,
      a1cAvg: a1cs.length
        ? Math.round((a1cs.reduce((s, x) => s + x, 0) / a1cs.length) * 10) / 10
        : null,
      a1cCount: a1cs.length,
      a1cDue: rows.filter((r) => r.a1cDue).length,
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
    controlledPct: SUGAR_CONTROLLED_PCT,
    totals: {
      ...stat(plans),
      started: plans.filter((p) => p.startedByDoctorId != null).length,
      callsMonth: calls.length,
    },
    byOutcome: SUGAR_CALL_OUTCOMES.map((k) => ({
      key: k,
      label: SUGAR_CALL_LABEL[k],
      count: calls.filter((c) => c.outcome === k).length,
    })),
    perDoctor,
    camp: SUGAR_CAMP_TEMPLATE,
  };
}

export type ClinicSugarCare = Awaited<ReturnType<typeof clinicSugarCare>>;
