import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { careHelpersOf, istMinuteOf, personFirstName } from "./daily-checkin";
import {
  FALL_PLACE_LABEL,
  RISK_CUT,
  RISK_EVERY_DAYS,
  readSafetyAnswers,
  safetyProgress,
  type FallPlace,
} from "./falls";
import { dayLabel, daysBetween, exAddDays, exIstDay } from "./exercises";
import { notifyUser } from "./inbox";
import { quitFactsFor, quitSummaryLine } from "./quit-rewards";
import { breatheFactsFor, breatheSummaryLine } from "./breathe-rewards";
import { mindFactsFor, mindSummaryLine } from "./mind-rewards";
import { sugarFactsFor, sugarSummaryLine } from "./sugar-rewards";
import { jointFactsFor, jointSummaryLine } from "./joint-rewards";

/**
 * Plan M3: the doctor and clinic side of care for older parents at home.
 * Doctors see which of their patients who use the daily check-in or the
 * falls tools may need a call, and note how the call went; clinic owners
 * see the totals across their doctors; caregivers get a short summary of
 * the month just gone.
 */

export const CALL_OUTCOMES = [
  "fine",
  "needs_visit",
  "booked",
  "no_answer",
  "message",
] as const;
export type CallOutcome = (typeof CALL_OUTCOMES)[number];

export const CALL_OUTCOME_LABEL: Record<CallOutcome, string> = {
  fine: "Spoke, doing fine",
  needs_visit: "Spoke, needs a visit",
  booked: "Visit booked",
  no_answer: "No answer",
  message: "Left a message with family",
};

export type OlderFlag =
  "fall" | "fallSerious" | "risk" | "unwell" | "missed" | "riskDue";

const FLAG_WEIGHT: Record<OlderFlag, number> = {
  fallSerious: 4,
  fall: 3,
  risk: 2,
  unwell: 2,
  missed: 1,
  riskDue: 0,
};

/** A called patient drops into "Called recently" for this many days. */
export const CALL_QUIET_DAYS = 7;

export type OlderSignals = {
  falls30: { day: string; place: string; serious: boolean }[];
  riskScore: number | null;
  riskDay: string | null;
  usesCheckin: boolean;
  checkinSince: string | null;
  checked14: number;
  unwell14: number;
  window14: number;
};

/** Why a patient may need a look, most pressing first, with plain words for each. */
export function olderFlags(
  s: OlderSignals,
  today: string,
): { key: OlderFlag; text: string }[] {
  const out: { key: OlderFlag; text: string }[] = [];
  if (s.falls30.length) {
    const serious = s.falls30.some((f) => f.serious);
    const latest = s.falls30[0]!;
    out.push({
      key: serious ? "fallSerious" : "fall",
      text: `${s.falls30.length} fall${s.falls30.length > 1 ? "s" : ""} in 30 days (latest ${dayLabel(latest.day)}, ${latest.place.toLowerCase()}${serious ? "; needed care or couldn't get up" : ""})`,
    });
  }
  if (s.riskScore != null && s.riskScore >= RISK_CUT)
    out.push({
      key: "risk",
      text: `Fall-risk ${s.riskScore} of 14${s.riskDay ? ` (${dayLabel(s.riskDay)})` : ""}`,
    });
  if (s.unwell14 >= 2)
    out.push({
      key: "unwell",
      text: `Not well on ${s.unwell14} of the last 14 days`,
    });
  const missed = s.window14 - s.checked14;
  if (s.usesCheckin && s.window14 >= 5 && missed >= 4)
    out.push({
      key: "missed",
      text: `Missed ${missed} of ${s.window14} daily check-ins`,
    });
  if (
    s.usesCheckin &&
    (!s.riskDay || exAddDays(s.riskDay, RISK_EVERY_DAYS) <= today)
  )
    out.push({ key: "riskDue", text: "Yearly fall-risk check due" });
  return out.sort((a, b) => FLAG_WEIGHT[b.key] - FLAG_WEIGHT[a.key]);
}

export const flagWeight = (flags: { key: OlderFlag }[]) =>
  flags.reduce((n, f) => n + FLAG_WEIGHT[f.key], 0);

/** Signals for many patients at once. */
async function signalsFor(
  db: PrismaClient,
  userIds: string[],
  now: Date,
): Promise<Map<string, OlderSignals>> {
  const today = exIstDay(now);
  const from30 = exAddDays(today, -30);
  const from14 = exAddDays(today, -14);
  const [setups, falls, checks, days] = await Promise.all([
    db.dailyCheckin.findMany({
      where: { userId: { in: userIds } },
      select: { userId: true, active: true, createdAt: true },
    }),
    db.fallEvent.findMany({
      where: { userId: { in: userIds }, day: { gte: from30 } },
      orderBy: { day: "desc" },
      select: { userId: true, day: true, place: true, hurt: true, gotUp: true },
    }),
    db.fallRiskCheck.findMany({
      where: { userId: { in: userIds } },
      orderBy: { createdAt: "desc" },
      select: { userId: true, score: true, createdAt: true },
    }),
    db.dailyCheckinDay.findMany({
      where: { userId: { in: userIds }, day: { gte: from14, lt: today } },
      select: { userId: true, status: true },
    }),
  ]);
  const out = new Map<string, OlderSignals>();
  const get = (id: string) => {
    let s = out.get(id);
    if (!s) {
      s = {
        falls30: [],
        riskScore: null,
        riskDay: null,
        usesCheckin: false,
        checkinSince: null,
        checked14: 0,
        unwell14: 0,
        window14: 0,
      };
      out.set(id, s);
    }
    return s;
  };
  for (const c of setups) {
    if (!c.active) continue;
    const s = get(c.userId);
    s.usesCheckin = true;
    s.checkinSince = exIstDay(c.createdAt);
    const first = s.checkinSince > from14 ? s.checkinSince : from14;
    s.window14 = Math.max(0, daysBetween(first, today));
  }
  for (const f of falls)
    get(f.userId).falls30.push({
      day: f.day,
      place: FALL_PLACE_LABEL[f.place as FallPlace] ?? f.place,
      serious: f.hurt === "care" || !f.gotUp,
    });
  for (const c of checks) {
    const s = get(c.userId);
    if (s.riskDay) continue;
    s.riskScore = c.score;
    s.riskDay = exIstDay(c.createdAt);
  }
  for (const d of days) {
    const s = get(d.userId);
    s.checked14++;
    if (d.status === "unwell") s.unwell14++;
  }
  return out;
}

/** People seen by these doctors (as themselves, not a family member) in the last two years. */
async function patientsOf(
  db: PrismaClient,
  doctorProfileIds: string[],
  now: Date,
) {
  if (!doctorProfileIds.length) return new Map<string, string>();
  const rows = await db.appointment.findMany({
    where: {
      doctorProfileId: { in: doctorProfileIds },
      familyMemberId: null,
      startsAt: { gte: new Date(now.getTime() - 730 * 86_400_000) },
    },
    orderBy: { startsAt: "desc" },
    select: { patientUserId: true, doctorProfileId: true },
    take: 20000,
  });
  // patient → their most recent doctor among these.
  const out = new Map<string, string>();
  for (const r of rows)
    if (!out.has(r.patientUserId)) out.set(r.patientUserId, r.doctorProfileId);
  return out;
}

type Row = {
  patientUserId: string;
  patientKey: string;
  name: string;
  phone: string | null;
  doctor: string;
  flags: { key: OlderFlag; text: string }[];
  weight: number;
  usesCheckin: boolean;
  lastCall: {
    outcome: CallOutcome;
    outcomeLabel: string;
    note: string | null;
    dayLabel: string;
    byName: string;
    daysAgo: number;
  } | null;
};

async function buildRows(
  db: PrismaClient,
  doctorProfileIds: string[],
  docNames: Map<string, string>,
  now: Date,
) {
  const today = exIstDay(now);
  const patients = await patientsOf(db, doctorProfileIds, now);
  const ids = [...patients.keys()];
  const signals = ids.length
    ? await signalsFor(db, ids, now)
    : new Map<string, OlderSignals>();
  const tracked = [...signals.keys()];
  const [users, calls] = await Promise.all([
    db.user.findMany({
      where: { id: { in: tracked } },
      select: { id: true, name: true, phone: true },
    }),
    tracked.length
      ? db.olderCareCall.findMany({
          where: {
            patientUserId: { in: tracked },
            doctorProfileId: { in: doctorProfileIds },
          },
          orderBy: { createdAt: "desc" },
          take: 5000,
        })
      : [],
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
  const rows: Row[] = tracked.map((id) => {
    const s = signals.get(id)!;
    const flags = olderFlags(s, today);
    const c = lastCall.get(id);
    const callDay = c ? exIstDay(c.createdAt) : null;
    return {
      patientUserId: id,
      patientKey: `${id}:`,
      name: user.get(id)?.name ?? "Patient",
      phone: user.get(id)?.phone ?? null,
      doctor: docNames.get(patients.get(id)!) ?? "Doctor",
      flags,
      weight: flagWeight(flags),
      usesCheckin: s.usesCheckin,
      lastCall: c
        ? {
            outcome: c.outcome as CallOutcome,
            outcomeLabel:
              CALL_OUTCOME_LABEL[c.outcome as CallOutcome] ?? c.outcome,
            note: c.note,
            dayLabel: dayLabel(callDay!),
            byName: callerName.get(c.byUserId) ?? "Team",
            daysAgo: daysBetween(callDay!, today),
          }
        : null,
    };
  });
  const recentlyCalled = (r: Row) =>
    r.lastCall != null &&
    r.lastCall.daysAgo < CALL_QUIET_DAYS &&
    r.lastCall.outcome !== "no_answer";
  const flagged = rows
    .filter((r) => r.weight > 0 && !recentlyCalled(r))
    .sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name));
  const called = rows
    .filter((r) => r.weight > 0 && recentlyCalled(r))
    .sort((a, b) => a.lastCall!.daysAgo - b.lastCall!.daysAgo);
  const monthStart = `${today.slice(0, 7)}-01`;
  const monthCalls = calls.filter((c) => exIstDay(c.createdAt) >= monthStart);
  const byOutcome = CALL_OUTCOMES.map((o) => ({
    key: o,
    label: CALL_OUTCOME_LABEL[o],
    count: monthCalls.filter((c) => c.outcome === o).length,
  }));
  return {
    rows,
    flagged,
    called,
    counts: {
      tracked: rows.length,
      usingCheckin: rows.filter((r) => r.usesCheckin).length,
      flagged: flagged.length,
      falls30: rows.filter((r) => r.flags.some((f) => f.key.startsWith("fall")))
        .length,
      highRisk: rows.filter((r) => r.flags.some((f) => f.key === "risk"))
        .length,
      callsMonth: monthCalls.length,
    },
    byOutcome,
    monthCalls,
    patients,
  };
}

async function doctorProfileOf(db: PrismaClient, doctorUserId: string) {
  const d = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: { id: true, displayName: true, user: { select: { name: true } } },
  });
  if (!d)
    throw new AuthorizationError("NOT_FOUND", "Doctor profile not found.", 404);
  return d;
}

/** Doctor: older patients who may need a call, the ones called recently and this month's call outcomes. */
export async function doctorOlderCare(
  db: PrismaClient,
  doctorUserId: string,
  now = new Date(),
) {
  const d = await doctorProfileOf(db, doctorUserId);
  const name = d.displayName?.trim() || d.user.name || "Doctor";
  const r = await buildRows(db, [d.id], new Map([[d.id, name]]), now);
  return {
    todayLabel: dayLabel(exIstDay(now)),
    flagged: r.flagged,
    called: r.called,
    counts: r.counts,
    byOutcome: r.byOutcome,
    outcomes: CALL_OUTCOMES.map((k) => ({
      key: k,
      label: CALL_OUTCOME_LABEL[k],
    })),
  };
}

export type DoctorOlderCare = Awaited<ReturnType<typeof doctorOlderCare>>;

/** `{ patientUserId, outcome, note? }`: note how a call to an older patient went. */
export async function logOlderCareCall(
  db: PrismaClient,
  doctorUserId: string,
  input: { patientUserId?: unknown; outcome?: unknown; note?: unknown },
  now = new Date(),
) {
  const d = await doctorProfileOf(db, doctorUserId);
  const outcome = String(input.outcome ?? "");
  if (!(CALL_OUTCOMES as readonly string[]).includes(outcome))
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Pick how the call went.",
      400,
    );
  const patientUserId = String(input.patientUserId ?? "");
  const seen = await db.appointment.findFirst({
    where: { doctorProfileId: d.id, patientUserId, familyMemberId: null },
    select: { id: true },
  });
  if (!seen)
    throw new AuthorizationError(
      "NOT_FOUND",
      "That patient wasn't found in your visits.",
      404,
    );
  const note =
    typeof input.note === "string" && input.note.trim()
      ? input.note.trim().slice(0, 300)
      : null;
  await db.olderCareCall.create({
    data: {
      doctorProfileId: d.id,
      byUserId: doctorUserId,
      patientUserId,
      outcome,
      note,
      createdAt: now,
    },
  });
  return doctorOlderCare(db, doctorUserId, now);
}

/** Clinic owner: older patients across the clinic's doctors. */
export async function clinicOlderCare(
  db: PrismaClient,
  clinicId: string,
  now = new Date(),
) {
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
  const r = await buildRows(db, [...docNames.keys()], docNames, now);
  const today = exIstDay(now);
  const monthStart = `${today.slice(0, 7)}-01`;
  const fallsMonth = r.rows.length
    ? await db.fallEvent.count({
        where: {
          userId: { in: r.rows.map((x) => x.patientUserId) },
          day: { gte: monthStart },
        },
      })
    : 0;
  const perDoctor = [...docNames.entries()]
    .map(([id, name]) => {
      const mine = r.rows.filter((x) => r.patients.get(x.patientUserId) === id);
      return {
        doctor: name,
        tracked: mine.length,
        flagged: r.flagged.filter((x) => r.patients.get(x.patientUserId) === id)
          .length,
        calls: r.monthCalls.filter((c) => c.doctorProfileId === id).length,
      };
    })
    .filter((p) => p.tracked > 0)
    .sort((a, b) => b.flagged - a.flagged || b.tracked - a.tracked);
  return {
    monthLabel: new Intl.DateTimeFormat("en-GB", {
      month: "long",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }).format(now),
    counts: { ...r.counts, fallsMonth },
    byOutcome: r.byOutcome,
    perDoctor,
    flagged: r.flagged.map((x) => ({ ...x, phone: null })),
  };
}

export type ClinicOlderCare = Awaited<ReturnType<typeof clinicOlderCare>>;

// ---------------------------------------------------------------------------
// Monthly family summary

/** The India-time calendar month before `today`: yyyy-mm, first and last day. */
export function previousMonth(today: string) {
  const [y, m] = today.split("-").map(Number) as [number, number];
  const py = m === 1 ? y - 1 : y;
  const pm = m === 1 ? 12 : m - 1;
  const key = `${py}-${String(pm).padStart(2, "0")}`;
  const last = new Date(Date.UTC(py, pm, 0)).getUTCDate();
  return {
    key,
    first: `${key}-01`,
    last: `${key}-${String(last).padStart(2, "0")}`,
  };
}

export function monthName(key: string) {
  const [y, m] = key.split("-").map(Number) as [number, number];
  return new Intl.DateTimeFormat("en-GB", {
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}

export type MonthFacts = {
  checkinDays: number | null;
  checked: number;
  unwell: number;
  falls: { place: string; serious: boolean }[];
  safety: { safe: number; of: number; answered: number } | null;
  riskDue: boolean;
  riskScore: number | null;
  /** Plan N3: false when the person only has a quit plan (no check-in or falls). */
  older?: boolean;
  /** Plan N3: the quit tobacco line, if they share milestones with family. */
  quit?: string | null;
  /** Plan O3: the breathing line, if they share their breathing plan with family. */
  breathe?: string | null;
  /** Plan P3: the Calm mind line (days noted; mood and sleep only if the person shares them with family). */
  mind?: string | null;
  /** Plan Q3: the Steady sugar line (share in range; values only if the person shares them with family). */
  sugar?: string | null;
  /** Plan R3: the Easy joints line (days noted and exercised; pain numbers only if the person shares them with family). */
  joints?: string | null;
};

/** Plain sentences for a caregiver's month summary. */
export function familySummaryText(who: string, f: MonthFacts): string {
  const parts: string[] = [];
  if (f.quit) parts.push(f.quit);
  if (f.breathe) parts.push(f.breathe);
  if (f.mind) parts.push(f.mind);
  if (f.sugar) parts.push(f.sugar);
  if (f.joints) parts.push(f.joints);
  if (f.older === false) return parts.join(" ");
  if (f.checkinDays)
    parts.push(
      `Checked in on ${f.checked} of ${f.checkinDays} days${f.unwell ? `, not well on ${f.unwell}` : ""}.`,
    );
  if (f.falls.length) {
    const places = [...new Set(f.falls.map((x) => x.place.toLowerCase()))];
    parts.push(
      `${f.falls.length} fall${f.falls.length > 1 ? "s" : ""} noted (${places.join(", ")})${f.falls.some((x) => x.serious) ? ", one needed care or help to get up" : ""}.`,
    );
  } else parts.push("No falls noted.");
  if (f.safety && f.safety.answered)
    parts.push(`Home safety: ${f.safety.safe} of ${f.safety.of} safe.`);
  if (f.riskDue) parts.push(`${who}'s yearly fall-risk check is due.`);
  else if (f.riskScore != null && f.riskScore >= RISK_CUT)
    parts.push("The last fall-risk check showed a higher risk.");
  return parts.join(" ");
}

/**
 * Sweep step: in the first week of each month (10 am to 6 pm), every
 * caregiver gets one summary per person they help who uses the daily
 * check-in, has noted a fall that month or (Plan N3) has a quit tobacco plan
 * they share with family.
 */
/** Every matching row, read in pages of `size` in id order so nobody is cut off. */
async function allById<T extends { id: string }>(
  read: (page: {
    orderBy: { id: "asc" };
    take: number;
    cursor?: { id: string };
    skip?: number;
  }) => Promise<T[]>,
  size = 5000,
): Promise<T[]> {
  const out: T[] = [];
  let cursor: string | undefined;
  for (;;) {
    const rows = await read({
      orderBy: { id: "asc" },
      take: size,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    out.push(...rows);
    if (rows.length < size) return out;
    cursor = rows[rows.length - 1]!.id;
  }
}

export async function sendFamilySummaries(db: PrismaClient, now = new Date()) {
  const minute = istMinuteOf(now);
  const today = exIstDay(now);
  if (minute < 10 * 60 || minute >= 18 * 60 || Number(today.slice(8)) > 7)
    return { familySummaries: 0 };
  const pm = previousMonth(today);
  const [setups, fallUsers, quitters, breathers, minders, sugarers, jointers] =
    await Promise.all([
      allById((pg) =>
        db.dailyCheckin.findMany({
          where: { active: true },
          select: { id: true, userId: true, createdAt: true },
          ...pg,
        }),
      ),
      db.fallEvent.findMany({
        where: { day: { gte: pm.first, lte: pm.last } },
        select: { userId: true },
        distinct: ["userId"],
      }),
      // Plan N3: quit plans running last month whose owner shares milestones with family.
      allById((pg) =>
        db.quitPlan.findMany({
          where: {
            status: "active",
            familyNotes: true,
            quitDate: { lte: pm.last },
          },
          select: { id: true, userId: true },
          ...pg,
        }),
      ),
      // Plan O3: breathing plans whose owner tells family about red days.
      allById((pg) =>
        db.breathePlan.findMany({
          where: { status: "active", redAlerts: true },
          select: { id: true, userId: true },
          ...pg,
        }),
      ),
      // Plan P3: Calm mind users who share with family (hard-day alerts or how they are doing).
      allById((pg) =>
        db.mindPlan.findMany({
          where: { OR: [{ familyAlerts: true }, { shareFamily: true }] },
          select: { id: true, userId: true },
          ...pg,
        }),
      ),
      // Plan Q3: Steady sugar users who tell family (alerts or their numbers).
      allById((pg) =>
        db.sugarPlan.findMany({
          where: {
            status: "active",
            OR: [{ familyAlerts: true }, { shareFamily: true }],
          },
          select: { id: true, userId: true },
          ...pg,
        }),
      ),
      // Plan R3: Easy joints users who tell family (alerts or their pain numbers).
      allById((pg) =>
        db.jointPlan.findMany({
          where: {
            status: "active",
            OR: [{ familyAlerts: true }, { shareFamily: true }],
          },
          select: { id: true, userId: true },
          ...pg,
        }),
      ),
    ]);
  const people = [
    ...new Set([
      ...setups.map((s) => s.userId),
      ...fallUsers.map((f) => f.userId),
      ...quitters.map((q) => q.userId),
      ...breathers.map((b) => b.userId),
      ...minders.map((m) => m.userId),
      ...sugarers.map((m) => m.userId),
      ...jointers.map((m) => m.userId),
    ]),
  ];
  const quitSet = new Set(quitters.map((q) => q.userId));
  const breatheSet = new Set(breathers.map((b) => b.userId));
  const mindSet = new Set(minders.map((m) => m.userId));
  const sugarSet = new Set(sugarers.map((m) => m.userId));
  const jointSet = new Set(jointers.map((m) => m.userId));
  const setupOf = new Map(setups.map((s) => [s.userId, s]));
  let sent = 0;
  for (const userId of people) {
    const helpers = await careHelpersOf(db, userId);
    if (!helpers.length) continue;
    // Skip the work when every helper already has this month's summary.
    const done = await db.patientMoment.findMany({
      where: {
        OR: helpers.map((h) => ({
          userId: h.userId,
          key: `fms:${pm.key}:${h.linkId}`,
        })),
      },
      select: { userId: true, key: true },
    });
    const doneKeys = new Set(done.map((d) => `${d.userId} ${d.key}`));
    if (
      helpers.every((h) =>
        doneKeys.has(`${h.userId} fms:${pm.key}:${h.linkId}`),
      )
    )
      continue;
    const setup = setupOf.get(userId);
    const startDay = setup ? exIstDay(setup.createdAt) : null;
    const hadFall = fallUsers.some((f) => f.userId === userId);
    const older = (Boolean(setup) && !(startDay! > pm.last)) || hadFall;
    const q = quitSet.has(userId)
      ? await quitFactsFor(db, userId, pm.first, pm.last, today)
      : null;
    const quit = q ? quitSummaryLine(q.facts, q.plan.slipAlerts) : null;
    const br = breatheSet.has(userId)
      ? await breatheFactsFor(db, userId, pm.first, pm.last)
      : null;
    const breathe = br ? breatheSummaryLine(br.facts) : null;
    const md = mindSet.has(userId)
      ? await mindFactsFor(db, userId, pm.first, pm.last)
      : null;
    const mind = md ? mindSummaryLine(md.facts, md.plan.shareFamily) : null;
    const sg = sugarSet.has(userId)
      ? await sugarFactsFor(db, userId, pm.first, pm.last)
      : null;
    const sugar = sg ? sugarSummaryLine(sg.facts, sg.plan.shareFamily) : null;
    const jt = jointSet.has(userId)
      ? await jointFactsFor(db, userId, pm.first, pm.last)
      : null;
    const joints = jt ? jointSummaryLine(jt.facts, jt.plan.shareFamily) : null;
    if (!older && !quit && !breathe && !mind && !sugar && !joints) continue;
    const [days, falls, safety, risk, person] = await Promise.all([
      db.dailyCheckinDay.findMany({
        where: { userId, day: { gte: pm.first, lte: pm.last } },
        select: { status: true },
      }),
      db.fallEvent.findMany({
        where: { userId, day: { gte: pm.first, lte: pm.last } },
        select: { place: true, hurt: true, gotUp: true },
      }),
      db.homeSafety.findUnique({ where: { userId } }),
      db.fallRiskCheck.findFirst({
        where: { userId },
        orderBy: { createdAt: "desc" },
      }),
      db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    ]);
    const from = startDay && startDay > pm.first ? startDay : pm.first;
    const checkinDays =
      startDay && startDay <= pm.last ? daysBetween(from, pm.last) + 1 : null;
    const progress = safety
      ? safetyProgress(readSafetyAnswers(safety.answers))
      : null;
    const riskDay = risk ? exIstDay(risk.createdAt) : null;
    const who = personFirstName(person?.name);
    const text = familySummaryText(who, {
      checkinDays,
      checked: days.length,
      unwell: days.filter((d) => d.status === "unwell").length,
      falls: falls.map((f) => ({
        place: FALL_PLACE_LABEL[f.place as FallPlace] ?? f.place,
        serious: f.hurt === "care" || !f.gotUp,
      })),
      safety: progress,
      riskDue:
        Boolean(setup) &&
        (!riskDay || exAddDays(riskDay, RISK_EVERY_DAYS) <= today),
      riskScore: risk?.score ?? null,
      older,
      quit,
      breathe,
      mind,
      sugar,
      joints,
    });
    for (const h of helpers) {
      const claimed = await db.patientMoment.createMany({
        data: [
          {
            userId: h.userId,
            key: `fms:${pm.key}:${h.linkId}`,
            notifiedAt: now,
          },
        ],
        skipDuplicates: true,
      });
      if (!claimed.count) continue;
      await notifyUser(
        db,
        {
          userId: h.userId,
          kind: "reminder",
          title: `${who}'s ${monthName(pm.key)} at a glance`,
          body: text,
          href: `/patient/caring/${h.linkId}`,
        },
        { now, push: false },
      ).catch(() => null);
      sent++;
    }
  }
  return { familySummaries: sent };
}
