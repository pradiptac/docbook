import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { PROCEDURE_LIBRARY } from "./procedure-library";
import {
  REVIEW_LABEL,
  WARN_LABEL,
  checkinsFor,
  istDatePlus,
  recoveryDay,
  type WarnReason,
} from "./procedure-recovery";
import type { ReviewKind } from "./procedure-library";

/**
 * Plan J3: the doctor's and clinic's view of procedures: what is coming up,
 * who is recovering (warning signs first), how recovery shows up in the
 * pre-visit brief, and outcome numbers over the last 90 days.
 *
 * Clinic owners see summaries only: no wound photos or patient notes.
 */

const DAY = 86400_000;
export const OUTCOME_DAYS = 90;
/** Below this many procedures the percentages are shown greyed as "too few". */
export const PROCEDURE_MIN_SAMPLE = 5;
const NOT_KEPT = ["HELD", "CANCELLED", "EXPIRED", "NO_SHOW"] as const;

export type ProcedureScope = { doctorProfileId: string } | { clinicId: string };

type BoardPlan = {
  id: string;
  doctorProfileId: string;
  doctorUserId: string;
  patientUserId: string;
  familyMemberId: string | null;
  appointmentId: string | null;
  templateKey: string;
  title: string;
  scheduledAt: Date;
  place: string | null;
  status: string;
  steps: unknown;
  checked: string[];
  acknowledgedAt: Date | null;
  recoveryDays: number;
  reviewAfterDays: number | null;
  reviewKind: string | null;
};

type Checkin = Awaited<ReturnType<typeof checkinsFor>>[number];

const SELECT = {
  id: true,
  doctorProfileId: true,
  doctorUserId: true,
  patientUserId: true,
  familyMemberId: true,
  appointmentId: true,
  templateKey: true,
  title: true,
  scheduledAt: true,
  place: true,
  status: true,
  steps: true,
  checked: true,
  acknowledgedAt: true,
  recoveryDays: true,
  reviewAfterDays: true,
  reviewKind: true,
} as const;

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : null);
const avg = (xs: number[]) =>
  xs.length
    ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10
    : null;

function stepCount(p: BoardPlan) {
  const steps = Array.isArray(p.steps) ? (p.steps as { id: string }[]) : [];
  const ids = new Set(steps.map((s) => s.id));
  return {
    total: steps.length,
    checked: p.checked.filter((c) => ids.has(c)).length,
  };
}

function procedureLabel(p: Pick<BoardPlan, "templateKey" | "title">) {
  if (p.templateKey === "custom") return p.title;
  return (
    PROCEDURE_LIBRARY.find((t) => t.key === p.templateKey)?.title ?? p.title
  );
}

/** Sent plans in the window, limited to the scope (a clinic: plans made from its visits). */
async function scopedPlans(
  db: PrismaClient,
  scope: ProcedureScope,
  from: Date,
  to: Date,
): Promise<BoardPlan[]> {
  const base = {
    sentAt: { not: null },
    scheduledAt: { gte: from, lte: to },
  };
  if ("doctorProfileId" in scope)
    return (await db.procedurePlan.findMany({
      where: { ...base, doctorProfileId: scope.doctorProfileId },
      orderBy: { scheduledAt: "asc" },
      select: SELECT,
    })) as BoardPlan[];
  const rows = (await db.procedurePlan.findMany({
    where: { ...base, appointmentId: { not: null } },
    orderBy: { scheduledAt: "asc" },
    select: SELECT,
  })) as BoardPlan[];
  if (!rows.length) return rows;
  const mine = await db.appointment.findMany({
    where: {
      id: { in: rows.map((r) => r.appointmentId!) },
      clinicBranch: { clinicId: scope.clinicId },
    },
    select: { id: true },
  });
  const ok = new Set(mine.map((a) => a.id));
  return rows.filter((r) => ok.has(r.appointmentId!));
}

async function names(db: PrismaClient, plans: BoardPlan[]) {
  const [users, members, doctors] = await Promise.all([
    db.user.findMany({
      where: { id: { in: [...new Set(plans.map((p) => p.patientUserId))] } },
      select: { id: true, name: true },
    }),
    db.patientFamilyMember.findMany({
      where: {
        id: {
          in: [
            ...new Set(
              plans
                .map((p) => p.familyMemberId)
                .filter((x): x is string => !!x),
            ),
          ],
        },
      },
      select: { id: true, fullName: true },
    }),
    db.doctorProfile.findMany({
      where: { id: { in: [...new Set(plans.map((p) => p.doctorProfileId))] } },
      select: { id: true, displayName: true, user: { select: { name: true } } },
    }),
  ]);
  const u = new Map(users.map((x) => [x.id, x.name]));
  const m = new Map(members.map((x) => [x.id, x.fullName]));
  const d = new Map(doctors.map((x) => [x.id, x.displayName || x.user.name]));
  return {
    patient: (p: BoardPlan) =>
      (p.familyMemberId ? m.get(p.familyMemberId) : null) ??
      u.get(p.patientUserId) ??
      "Patient",
    doctor: (p: BoardPlan) => d.get(p.doctorProfileId) ?? "Doctor",
  };
}

/** Which plans with a follow-up due by now had a later visit booked with the same doctor. */
async function followUpsKept(
  db: PrismaClient,
  plans: BoardPlan[],
  now: Date,
): Promise<Map<string, boolean>> {
  const due = plans.filter(
    (p) =>
      p.status !== "cancelled" &&
      p.reviewAfterDays != null &&
      p.scheduledAt.getTime() + p.reviewAfterDays * DAY <= now.getTime(),
  );
  const out = new Map<string, boolean>();
  if (!due.length) return out;
  const visits = await db.appointment.findMany({
    where: {
      doctorProfileId: { in: [...new Set(due.map((p) => p.doctorProfileId))] },
      patientUserId: { in: [...new Set(due.map((p) => p.patientUserId))] },
      status: { notIn: [...NOT_KEPT] },
      startsAt: {
        gt: new Date(Math.min(...due.map((p) => p.scheduledAt.getTime()))),
      },
    },
    select: {
      id: true,
      doctorProfileId: true,
      patientUserId: true,
      familyMemberId: true,
      startsAt: true,
    },
  });
  for (const p of due) {
    // A visit from 12 hours after the procedure up to two weeks past the due date.
    const from = p.scheduledAt.getTime() + DAY / 2;
    const to = p.scheduledAt.getTime() + (p.reviewAfterDays! + 14) * DAY;
    out.set(
      p.id,
      visits.some(
        (v) =>
          v.id !== p.appointmentId &&
          v.doctorProfileId === p.doctorProfileId &&
          v.patientUserId === p.patientUserId &&
          (v.familyMemberId ?? null) === (p.familyMemberId ?? null) &&
          v.startsAt.getTime() >= from &&
          v.startsAt.getTime() <= to,
      ),
    );
  }
  return out;
}

/* ------------------------------------------------------------ pure outcome maths */

export type ProcedureOutcomeInput = {
  plans: Pick<
    BoardPlan,
    | "id"
    | "templateKey"
    | "title"
    | "status"
    | "scheduledAt"
    | "steps"
    | "checked"
    | "acknowledgedAt"
    | "recoveryDays"
  >[];
  checkins: Pick<Checkin, "planId" | "day" | "pain" | "warn">[];
  kept: Map<string, boolean>;
  now: Date;
};

/** Pure: outcome numbers for procedures done in the window. */
export function procedureOutcomes({
  plans,
  checkins,
  kept,
  now,
}: ProcedureOutcomeInput) {
  const done = plans.filter(
    (p) => p.status !== "cancelled" && p.scheduledAt <= now,
  );
  const cancelled = plans.filter((p) => p.status === "cancelled").length;
  const byPlan = new Map<string, typeof checkins>();
  for (const c of checkins) {
    const list = byPlan.get(c.planId) ?? [];
    list.push(c);
    byPlan.set(c.planId, list);
  }
  const read = done.filter((p) => p.acknowledgedAt).length;
  const ready = done
    .map((p) => stepCount(p as BoardPlan))
    .filter((s) => s.total > 0)
    .map((s) => s.checked / s.total);
  // Plans whose first check-in day has come.
  const askable = done.filter(
    (p) => p.recoveryDays > 0 && recoveryDay(p.scheduledAt, now) >= 1,
  );
  let expected = 0;
  let answered = 0;
  for (const p of askable) {
    const upTo = Math.min(p.recoveryDays, recoveryDay(p.scheduledAt, now));
    expected += upTo;
    answered += (byPlan.get(p.id) ?? []).filter(
      (c) => c.day >= 1 && c.day <= upTo,
    ).length;
  }
  const withCheckins = done.filter((p) => (byPlan.get(p.id) ?? []).length);
  const warned = withCheckins.filter((p) =>
    (byPlan.get(p.id) ?? []).some((c) => c.warn),
  );
  const firstPain: number[] = [];
  const lastPain: number[] = [];
  for (const p of withCheckins) {
    const list = [...(byPlan.get(p.id) ?? [])].sort((a, b) => a.day - b.day);
    if (list.length < 2) continue;
    firstPain.push(list[0]!.pain);
    lastPain.push(list[list.length - 1]!.pain);
  }
  const keptDue = done.filter((p) => kept.has(p.id));
  const keptYes = keptDue.filter((p) => kept.get(p.id));

  const groups = new Map<string, typeof done>();
  for (const p of done) {
    const label = procedureLabel(p);
    groups.set(label, [...(groups.get(label) ?? []), p]);
  }
  const byProcedure = [...groups.entries()]
    .map(([label, list]) => {
      const ci = list.filter((p) => (byPlan.get(p.id) ?? []).length);
      const due = list.filter((p) => kept.has(p.id));
      return {
        label,
        count: list.length,
        warnPct: pct(
          ci.filter((p) => (byPlan.get(p.id) ?? []).some((c) => c.warn)).length,
          ci.length,
        ),
        followUpPct: pct(due.filter((p) => kept.get(p.id)).length, due.length),
      };
    })
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  return {
    days: OUTCOME_DAYS,
    total: done.length,
    cancelled,
    readPct: pct(read, done.length),
    readyPct: ready.length
      ? Math.round((ready.reduce((a, b) => a + b, 0) / ready.length) * 100)
      : null,
    checkedInPct: pct(
      askable.filter((p) => (byPlan.get(p.id) ?? []).some((c) => c.day >= 1))
        .length,
      askable.length,
    ),
    checkinDaysPct: pct(answered, expected),
    warnPct: pct(warned.length, withCheckins.length),
    warned: warned.length,
    followUp: {
      due: keptDue.length,
      kept: keptYes.length,
      pct: pct(keptYes.length, keptDue.length),
    },
    pain: firstPain.length
      ? { first: avg(firstPain), last: avg(lastPain), n: firstPain.length }
      : null,
    byProcedure,
    minSample: PROCEDURE_MIN_SAMPLE,
  };
}

export type ProcedureOutcomes = ReturnType<typeof procedureOutcomes>;

/* ------------------------------------------------------------ board pieces */

function upcomingItem(p: BoardPlan, n: Awaited<ReturnType<typeof names>>) {
  const s = stepCount(p);
  return {
    id: p.id,
    at: p.scheduledAt.toISOString(),
    title: p.title,
    patient: n.patient(p),
    doctor: n.doctor(p),
    place: p.place,
    status: p.status,
    checked: s.checked,
    total: s.total,
    read: !!p.acknowledgedAt,
  };
}

export type ProcedureCalendarItem = ReturnType<typeof upcomingItem>;

function recoveringItem(
  p: BoardPlan,
  list: Checkin[],
  n: Awaited<ReturnType<typeof names>>,
  now: Date,
) {
  const mine = list
    .filter((c) => c.planId === p.id)
    .sort((a, b) => a.day - b.day);
  const day = recoveryDay(p.scheduledAt, now);
  const last = mine[mine.length - 1] ?? null;
  const lastWarn = [...mine].reverse().find((c) => c.warn) ?? null;
  return {
    id: p.id,
    title: p.title,
    patient: n.patient(p),
    doctor: n.doctor(p),
    day,
    days: p.recoveryDays,
    checkins: mine.length,
    pains: mine.map((c) => ({ day: c.day, pain: c.pain, warn: c.warn })),
    lastPain: last?.pain ?? null,
    checkedToday: last?.day === day,
    warnings: mine.filter((c) => c.warn).length,
    lastWarning: lastWarn
      ? {
          day: lastWarn.day,
          date: istDatePlus(p.scheduledAt, lastWarn.day),
          reasons: lastWarn.reasons.map(
            (r) => WARN_LABEL[r as WarnReason]?.en ?? r,
          ),
        }
      : null,
  };
}

export type ProcedureRecoveringItem = ReturnType<typeof recoveringItem>;

async function board(db: PrismaClient, scope: ProcedureScope, now: Date) {
  const from = new Date(now.getTime() - OUTCOME_DAYS * DAY);
  const to = new Date(now.getTime() + 60 * DAY);
  const plans = await scopedPlans(db, scope, from, to);
  const [n, checkins, kept] = await Promise.all([
    names(db, plans),
    checkinsFor(
      db,
      plans.map((p) => p.id),
    ),
    followUpsKept(db, plans, now),
  ]);
  // Today (IST) onwards, so this morning's procedures stay on the calendar.
  const todayStart = now.getTime() - recoveryDayOffset(now);
  const upcoming = plans
    .filter(
      (p) => p.status !== "cancelled" && p.scheduledAt.getTime() >= todayStart,
    )
    .map((p) => upcomingItem(p, n));
  const recovering = plans
    .filter(
      (p) =>
        p.status !== "cancelled" &&
        p.scheduledAt <= now &&
        p.recoveryDays > 0 &&
        recoveryDay(p.scheduledAt, now) <= p.recoveryDays,
    )
    .map((p) => recoveringItem(p, checkins, n, now))
    .sort(
      (a, b) =>
        b.warnings - a.warnings ||
        Number(a.checkedToday) - Number(b.checkedToday) ||
        a.day - b.day,
    );
  const past = plans.filter((p) => p.scheduledAt <= now);
  const outcomes = procedureOutcomes({ plans: past, checkins, kept, now });
  return { plans, past, checkins, kept, n, upcoming, recovering, outcomes };
}

/** Milliseconds since IST midnight. */
function recoveryDayOffset(now: Date) {
  const ist = now.getTime() + 330 * 60_000;
  return ist % DAY;
}

/** Doctor: upcoming procedures for the calendar and the outcome numbers. */
export async function doctorProcedureBoard(
  db: PrismaClient,
  doctorUserId: string,
  now = new Date(),
) {
  const doc = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: { id: true },
  });
  if (!doc)
    throw new AuthorizationError("NOT_FOUND", "Doctor profile not found.", 404);
  const b = await board(db, { doctorProfileId: doc.id }, now);
  return { upcoming: b.upcoming, outcomes: b.outcomes };
}

/** Clinic owner: procedures from the clinic's visits, recovery summaries (no photos or notes), outcomes and a per-doctor split. */
export async function clinicProcedures(
  db: PrismaClient,
  clinicId: string,
  now = new Date(),
) {
  const b = await board(db, { clinicId }, now);
  const docs = new Map<string, BoardPlan[]>();
  for (const p of b.past)
    docs.set(p.doctorProfileId, [...(docs.get(p.doctorProfileId) ?? []), p]);
  const byDoctor = [...docs.values()]
    .map((list) => {
      const o = procedureOutcomes({
        plans: list,
        checkins: b.checkins,
        kept: b.kept,
        now,
      });
      return {
        doctor: b.n.doctor(list[0]!),
        total: o.total,
        checkedInPct: o.checkedInPct,
        warnPct: o.warnPct,
        followUpPct: o.followUp.pct,
      };
    })
    .filter((d) => d.total > 0)
    .sort((a, c) => c.total - a.total);
  return {
    upcoming: b.upcoming,
    recovering: b.recovering,
    outcomes: b.outcomes,
    byDoctor,
  };
}

export type ClinicProceduresView = Awaited<ReturnType<typeof clinicProcedures>>;

/* ------------------------------------------------------------ pre-visit brief */

export type ProcedureBriefPoint = {
  tone: "info" | "warn" | "good";
  text: string;
  href: string;
};

/** Plan J3: the procedure planned for, or recently done on, this patient by this doctor. */
export async function proceduresForVisit(
  db: PrismaClient,
  visit: {
    doctorProfileId: string;
    patientUserId: string;
    familyMemberId: string | null;
    startsAt: Date;
  },
): Promise<ProcedureBriefPoint[]> {
  const plans = (await db.procedurePlan.findMany({
    where: {
      doctorProfileId: visit.doctorProfileId,
      patientUserId: visit.patientUserId,
      familyMemberId: visit.familyMemberId,
      sentAt: { not: null },
      status: { not: "cancelled" },
      scheduledAt: {
        gte: new Date(visit.startsAt.getTime() - 95 * DAY),
        lte: new Date(visit.startsAt.getTime() + 60 * DAY),
      },
    },
    orderBy: { scheduledAt: "desc" },
    take: 3,
    select: SELECT,
  })) as BoardPlan[];
  if (!plans.length) return [];
  const checkins = await checkinsFor(
    db,
    plans.map((p) => p.id),
  );
  const out: ProcedureBriefPoint[] = [];
  for (const p of plans) {
    const href = `/doctor/procedures#${p.id}`;
    const date = istDatePlus(p.scheduledAt, 0);
    if (p.scheduledAt > visit.startsAt) {
      const s = stepCount(p);
      out.push({
        tone: "info",
        href,
        text: `Procedure planned: ${p.title} on ${date}${s.total ? `; getting ready ${s.checked} of ${s.total} steps ticked` : ""}; information sheet ${p.acknowledgedAt ? "read" : "not read yet"}`,
      });
      continue;
    }
    const day = recoveryDay(p.scheduledAt, visit.startsAt);
    const mine = checkins
      .filter((c) => c.planId === p.id)
      .sort((a, b) => a.day - b.day);
    const bits: string[] = [];
    if (mine.length) {
      bits.push(
        `${mine.length} check-in${mine.length === 1 ? "" : "s"}, pain ${mine.map((c) => c.pain).join(" → ")}/10`,
      );
      const warns = mine.filter((c) => c.warn);
      if (warns.length)
        bits.push(
          `warning signs on ${warns
            .map(
              (c) =>
                `day ${c.day} (${c.reasons.map((r) => (WARN_LABEL[r as WarnReason]?.en ?? r).toLowerCase()).join(", ")})`,
            )
            .join("; ")}`,
        );
      const photos = mine.filter((c) => c.photoKey).length;
      if (photos) bits.push(`${photos} photo${photos === 1 ? "" : "s"}`);
    } else if (p.recoveryDays > 0) bits.push("no recovery check-ins");
    if (p.reviewAfterDays != null) {
      const due = p.scheduledAt.getTime() + p.reviewAfterDays * DAY;
      if (Math.abs(visit.startsAt.getTime() - due) <= 7 * DAY)
        bits.push(
          `${REVIEW_LABEL[(p.reviewKind as ReviewKind) ?? "review"]?.en.toLowerCase() ?? "review"} ${due > visit.startsAt.getTime() ? "is" : "was"} due ${istDatePlus(p.scheduledAt, p.reviewAfterDays)}`,
        );
    }
    if (!bits.length) continue;
    out.push({
      tone: mine.some((c) => c.warn) ? "warn" : "info",
      href,
      text: `After ${p.title} on ${date} (day ${day}): ${bits.join("; ")}`,
    });
  }
  return out;
}
