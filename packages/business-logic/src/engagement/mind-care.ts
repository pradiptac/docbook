import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { dayLabel, daysBetween, exAddDays, exIstDay } from "./exercises";
import { notifyUser } from "./inbox";
import { doctorProfileOf, patientsOf, seenBy } from "./quit-care";
import {
  MIND_TAGS,
  mindCheckLevel,
  mindWeek,
  type MindCheckLevel,
  type MindTag,
} from "./mind";

/**
 * Plan P2: the doctor and clinic side of Calm mind. Mood details are private:
 * a doctor sees a patient's moods, sleep and check scores only once the
 * patient turns on "share with my doctors", and never their notes. Patients
 * whose check score is high or went up, who had a run of low days or who
 * sleep poorly come first. A doctor can suggest the companion at a visit
 * and note how each call went. Clinic owners see counts per doctor (from
 * patients who share), check score trends and a wellbeing camp template.
 */

const bad = (msg: string) =>
  new AuthorizationError("VALIDATION_ERROR", msg, 400);

export const MIND_TAG_LABEL: Record<MindTag, string> = {
  work: "Work",
  family: "Family",
  health: "Health",
  money: "Money",
  sleep: "Sleep",
  study: "Studies",
  friends: "Friends",
  lonely: "Feeling alone",
};

export const MIND_LEVEL_LABEL: Record<MindCheckLevel, string> = {
  fine: "Settled",
  mood: "Low mood",
  worry: "A lot of worry",
  both: "Low mood and worry",
};

export const MIND_CALL_OUTCOMES = [
  "well",
  "support",
  "visit",
  "referred",
  "no_answer",
  "message",
] as const;
export type MindCallOutcome = (typeof MIND_CALL_OUTCOMES)[number];
export const MIND_CALL_LABEL: Record<MindCallOutcome, string> = {
  well: "Spoke, doing well",
  support: "Spoke, gave support and tips",
  visit: "Asked to come in for a visit",
  referred: "Referred to counselling or Tele-MANAS",
  no_answer: "No answer",
  message: "Left a message",
};

export type MindState =
  "check_high" | "rising" | "low_run" | "poor_sleep" | "quiet" | "steady";
export const MIND_STATE_LABEL: Record<MindState, string> = {
  check_high: "High check score",
  rising: "Check score went up",
  low_run: "Several low days",
  poor_sleep: "Poor sleep",
  quiet: "No notes this week",
  steady: "Steady",
};
const STATE_WEIGHT: Record<MindState, number> = {
  check_high: 5,
  rising: 4,
  low_run: 3,
  poor_sleep: 2,
  quiet: 1,
  steady: 0,
};

/** A check counts for 4 weeks. */
const CHECK_FRESH_DAYS = 28;
export const MIND_CALL_QUIET_DAYS = 7;

type DayRow = {
  day: string;
  mood: number;
  tags: string[];
  bedtime: string | null;
  sleepMinutes: number | null;
  rested: string | null;
};
type CheckRow = { day: string; phqScore: number; gadScore: number };

/** Pure: where a sharing patient stands, worst first. */
export function mindState(
  days: DayRow[],
  checks: CheckRow[],
  today: string,
): MindState {
  const [last, prev] = [...checks].sort((a, b) => b.day.localeCompare(a.day));
  const fresh = last && last.day >= exAddDays(today, -CHECK_FRESH_DAYS);
  if (fresh && mindCheckLevel(last.phqScore, last.gadScore) !== "fine")
    return "check_high";
  if (
    fresh &&
    prev &&
    last.phqScore + last.gadScore >= prev.phqScore + prev.gadScore + 2
  )
    return "rising";
  const w = mindWeek(days, today);
  const week = days.filter((d) => d.day >= exAddDays(today, -6));
  if (w.lowDays >= 3 || week.some((d) => d.mood === 1)) return "low_run";
  if ((w.nights >= 3 && (w.sleepAvg ?? 999) < 6 * 60) || w.tiredDays >= 4)
    return "poor_sleep";
  if (w.logged === 0) return "quiet";
  return "steady";
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);
const avg = (xs: number[]) =>
  xs.length
    ? Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 10) / 10
    : null;

async function dataFor(db: PrismaClient, userIds: string[], today: string) {
  const plans = userIds.length
    ? await db.mindPlan.findMany({ where: { userId: { in: userIds } } })
    : [];
  const shared = plans.filter((p) => p.shareDoctors).map((p) => p.userId);
  const [dayRows, checkRows] = shared.length
    ? await Promise.all([
        db.mindDay.findMany({
          where: {
            userId: { in: shared },
            day: { gte: exAddDays(today, -60) },
          },
          select: {
            userId: true,
            day: true,
            mood: true,
            tags: true,
            bedtime: true,
            sleepMinutes: true,
            rested: true,
          },
        }),
        db.mindCheck.findMany({
          where: { userId: { in: shared } },
          orderBy: { day: "desc" },
          select: { userId: true, day: true, phqScore: true, gadScore: true },
        }),
      ])
    : [[], []];
  const days = new Map<string, DayRow[]>();
  for (const d of dayRows)
    days.set(d.userId, [...(days.get(d.userId) ?? []), d]);
  const checks = new Map<string, CheckRow[]>();
  for (const c of checkRows)
    checks.set(c.userId, [...(checks.get(c.userId) ?? []), c]);
  return { plans, days, checks };
}

type CallRow = {
  outcome: MindCallOutcome;
  outcomeLabel: string;
  note: string | null;
  dayLabel: string;
  byName: string;
  daysAgo: number;
};

/** Doctor: patients using Calm mind who share with their doctors, who may need a call, and recent patients to suggest it to. */
export async function doctorMindCare(
  db: PrismaClient,
  doctorUserId: string,
  now = new Date(),
) {
  const d = await doctorProfileOf(db, doctorUserId);
  const today = exIstDay(now);
  const patients = await patientsOf(db, [d.id], now);
  const startedHere = await db.mindPlan.findMany({
    where: { startedByDoctorId: d.id },
    select: { userId: true },
  });
  const ids = [
    ...new Set([...patients.keys(), ...startedHere.map((p) => p.userId)]),
  ];
  const { plans, days, checks } = await dataFor(db, ids, today);
  const planIds = plans.map((p) => p.userId);
  const [users, calls, recent] = await Promise.all([
    db.user.findMany({
      where: { id: { in: planIds } },
      select: { id: true, name: true, phone: true },
    }),
    planIds.length
      ? db.mindCall.findMany({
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

  const sharing = plans.filter((p) => p.shareDoctors);
  const rows = sharing.map((p) => {
    const ds = days.get(p.userId) ?? [];
    const cs = checks.get(p.userId) ?? [];
    const state = mindState(ds, cs, today);
    const byDay = new Map(ds.map((x) => [x.day, x]));
    const tagCount = new Map<string, number>();
    for (const x of ds.filter((x) => x.day >= exAddDays(today, -29)))
      for (const t of x.tags) tagCount.set(t, (tagCount.get(t) ?? 0) + 1);
    const check = (c: CheckRow | undefined) =>
      c
        ? {
            phqScore: c.phqScore,
            gadScore: c.gadScore,
            total: c.phqScore + c.gadScore,
            level: mindCheckLevel(c.phqScore, c.gadScore),
            levelLabel:
              MIND_LEVEL_LABEL[mindCheckLevel(c.phqScore, c.gadScore)],
            dayLabel: dayLabel(c.day),
          }
        : null;
    const c = lastCall.get(p.userId);
    const callDay = c ? exIstDay(c.createdAt) : null;
    const call: CallRow | null = c
      ? {
          outcome: c.outcome as MindCallOutcome,
          outcomeLabel:
            MIND_CALL_LABEL[c.outcome as MindCallOutcome] ?? c.outcome,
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
      state,
      stateLabel: MIND_STATE_LABEL[state],
      weight: STATE_WEIGHT[state],
      week: mindWeek(ds, today),
      last14: Array.from({ length: 14 }, (_, i) => {
        const day = exAddDays(today, i - 13);
        return {
          day,
          label: dayLabel(day),
          mood: byDay.get(day)?.mood ?? null,
        };
      }),
      topTags: [...tagCount.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([k, n]) => ({
          key: k,
          label: MIND_TAG_LABEL[k as MindTag] ?? k,
          days: n,
        })),
      lastCheck: check(cs[0]),
      prevCheck: check(cs[1]),
      startedByYou: p.startedByDoctorId === d.id,
      lastCall: call,
    };
  });
  const calledRecently = (r: (typeof rows)[number]) =>
    r.lastCall != null &&
    r.lastCall.daysAgo < MIND_CALL_QUIET_DAYS &&
    r.lastCall.outcome !== "no_answer";
  const byWeight = (a: (typeof rows)[number], b: (typeof rows)[number]) =>
    b.weight - a.weight || a.name.localeCompare(b.name);
  const needCall = rows
    .filter((r) => r.weight >= 2 && !calledRecently(r))
    .sort(byWeight);
  const others = rows.filter((r) => !needCall.includes(r)).sort(byWeight);
  const notSharing = plans
    .filter((p) => !p.shareDoctors && p.startedByDoctorId === d.id)
    .map((p) => ({
      patientUserId: p.userId,
      name: user.get(p.userId)?.name ?? "Patient",
      startedLabel: dayLabel(exIstDay(p.createdAt)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const withPlan = new Set(planIds);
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
  const monthStart = `${today.slice(0, 7)}-01`;
  const checked = rows.filter((r) => r.lastCheck);

  return {
    todayLabel: dayLabel(today),
    needCall,
    others,
    notSharing,
    counts: {
      sharing: rows.length,
      notSharing: plans.length - rows.length,
      needCall: needCall.length,
      checkHigh: rows.filter((r) => r.state === "check_high").length,
      lowRun: rows.filter((r) => r.state === "low_run").length,
      poorSleep: rows.filter((r) => r.state === "poor_sleep").length,
      steady: rows.filter((r) => r.state === "steady").length,
      settledRate: pct(
        checked.filter((r) => r.lastCheck!.level === "fine").length,
        checked.length,
      ),
      startedByYou: plans.filter((p) => p.startedByDoctorId === d.id).length,
      callsMonth: calls.filter((c) => exIstDay(c.createdAt) >= monthStart)
        .length,
    },
    startable,
    outcomes: MIND_CALL_OUTCOMES.map((k) => ({
      key: k,
      label: MIND_CALL_LABEL[k],
    })),
    tags: MIND_TAGS.map((k) => ({ key: k, label: MIND_TAG_LABEL[k] })),
  };
}

export type DoctorMindCare = Awaited<ReturnType<typeof doctorMindCare>>;

export type DoctorMindAction = {
  action?: unknown;
  patientUserId?: unknown;
  outcome?: unknown;
  note?: unknown;
};

/**
 * Doctor actions:
 * - `{ action: "start", patientUserId }`: suggest Calm mind to a patient seen at a visit (they are told, and choose whether to share)
 * - `{ action: "call", patientUserId, outcome, note? }`
 */
export async function updateDoctorMindCare(
  db: PrismaClient,
  doctorUserId: string,
  input: DoctorMindAction,
  now = new Date(),
) {
  const d = await doctorProfileOf(db, doctorUserId);
  const patientUserId = String(input?.patientUserId ?? "");
  const action = String(input?.action ?? "");
  if (!["start", "call"].includes(action)) throw bad("Unknown action.");
  await seenBy(db, d.id, patientUserId);

  if (action === "start") {
    const existing = await db.mindPlan.findUnique({
      where: { userId: patientUserId },
      select: { id: true },
    });
    if (existing) throw bad("This patient already uses Calm mind.");
    await db.mindPlan.create({
      data: { userId: patientUserId, startedByDoctorId: d.id },
    });
    await notifyUser(
      db,
      {
        userId: patientUserId,
        kind: "health",
        title: `${d.name} suggested Calm mind for you`,
        body: "Note your mood and sleep each day, try the calm tools and take the two-week check. You choose whether your doctor can see it.",
        href: "/patient/mind",
      },
      { now, push: true },
    );
  } else {
    const plan = await db.mindPlan.findUnique({
      where: { userId: patientUserId },
      select: { id: true },
    });
    if (!plan) throw bad("This patient doesn't use Calm mind.");
    const outcome = String(input.outcome ?? "");
    if (!(MIND_CALL_OUTCOMES as readonly string[]).includes(outcome))
      throw bad("Pick how the call went.");
    await db.mindCall.create({
      data: {
        doctorProfileId: d.id,
        byUserId: doctorUserId,
        patientUserId,
        outcome,
        note:
          typeof input.note === "string" && input.note.trim()
            ? input.note.trim().slice(0, 300)
            : null,
        createdAt: now,
      },
    });
  }
  return doctorMindCare(db, doctorUserId, now);
}

// ---------------------------------------------------------------------------
// Clinic

/** A ready-made wellbeing camp for the clinic's camps page. */
export const MIND_CAMP_TEMPLATE = {
  kind: "camp",
  topic: "mind",
  title: "Mind and sleep wellbeing camp",
  summary:
    "A free, private chat about stress, low mood, worry and sleep, with simple tools to feel better",
  details:
    "Talk to a doctor in private about stress, worry, low mood or poor sleep. We take a short two-question check for mood and worry, share sleep habits that help and show you breathing and grounding exercises. You can start Calm mind in the Docbook app to note your mood and sleep each day. Everything you share stays private. Family members are welcome.",
  audience:
    "Anyone feeling stressed, low, worried or sleeping badly, students and older people too",
} as const;

/** Clinic owner: Calm mind across the clinic's doctors, from patients who share with their doctors. */
export async function clinicMindCare(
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
    ? await db.mindPlan.findMany({
        where: { startedByDoctorId: { in: docIds } },
        select: { userId: true, startedByDoctorId: true },
      })
    : [];
  const owner = new Map(patients);
  for (const s of startedHere) owner.set(s.userId, s.startedByDoctorId!);
  const { plans, days, checks } = await dataFor(db, [...owner.keys()], today);
  const monthStart = `${today.slice(0, 7)}-01`;
  const lastMonthStart = `${exAddDays(monthStart, -1).slice(0, 7)}-01`;
  const calls = docIds.length
    ? await db.mindCall.findMany({
        where: {
          doctorProfileId: { in: docIds },
          createdAt: { gte: new Date(`${monthStart}T00:00:00+05:30`) },
        },
        select: { doctorProfileId: true, outcome: true },
      })
    : [];

  const stat = (list: typeof plans) => {
    const shared = list.filter((p) => p.shareDoctors);
    // Low days and poor sleep count everyone they apply to, not only those whose worst state they are.
    const flags = shared.map((p) => {
      const ds = days.get(p.userId) ?? [];
      return {
        low: mindState(ds, [], today) === "low_run",
        sleep: (() => {
          const w = mindWeek(ds, today);
          return (
            (w.nights >= 3 && (w.sleepAvg ?? 999) < 6 * 60) || w.tiredDays >= 4
          );
        })(),
      };
    });
    const states = shared.map((p) =>
      mindState(days.get(p.userId) ?? [], checks.get(p.userId) ?? [], today),
    );
    const allChecks = shared.flatMap((p) => checks.get(p.userId) ?? []);
    const total = (c: CheckRow) => c.phqScore + c.gadScore;
    const active = shared.filter((p) =>
      (days.get(p.userId) ?? []).some((d) => d.day >= exAddDays(today, -29)),
    );
    const sleep = shared
      .map((p) => mindWeek(days.get(p.userId) ?? [], today).sleepAvg)
      .filter((x): x is number => x != null);
    return {
      using: list.length,
      sharing: shared.length,
      active: active.length,
      checkHigh: states.filter((s) => s === "check_high").length,
      lowRun: flags.filter((f) => f.low).length,
      poorSleep: flags.filter((f) => f.sleep).length,
      steady: states.filter((s) => s === "steady").length,
      checkAvgMonth: avg(
        allChecks.filter((c) => c.day >= monthStart).map(total),
      ),
      checkAvgLastMonth: avg(
        allChecks
          .filter((c) => c.day >= lastMonthStart && c.day < monthStart)
          .map(total),
      ),
      sleepAvg: sleep.length ? Math.round(avg(sleep)!) : null,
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
    .filter((p) => p.using > 0 || p.calls > 0)
    .sort((a, b) => b.sharing - a.sharing || a.doctor.localeCompare(b.doctor));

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
    byOutcome: MIND_CALL_OUTCOMES.map((k) => ({
      key: k,
      label: MIND_CALL_LABEL[k],
      count: calls.filter((c) => c.outcome === k).length,
    })),
    perDoctor,
    camp: MIND_CAMP_TEMPLATE,
  };
}

export type ClinicMindCare = Awaited<ReturnType<typeof clinicMindCare>>;
