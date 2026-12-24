import type { Prisma, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { visitActionLink } from "../appointments/confirmation";
import { formatIstDateTime } from "../utils/date-format";
import { notifyUser } from "./inbox";
import type { RecallScope } from "./recall";

/**
 * No-show guard: a simple, explainable risk score for upcoming visits from
 * the patient's own history and how the visit was booked, so the front desk
 * can ask the right people to confirm (or release the slot).
 */

export type RiskLevel = "low" | "medium" | "high";
export type RiskInput = {
  priorNoShows: number;
  priorCompleted: number;
  recentCancels: number;
  leadDays: number;
  firstVisit: boolean;
  payAtClinic: boolean;
  confirmed: boolean;
};

export function noShowRisk(i: RiskInput): {
  score: number;
  level: RiskLevel;
  reasons: string[];
} {
  let score = 0;
  const reasons: string[] = [];
  if (i.priorNoShows) {
    score += Math.min(60, i.priorNoShows * 30);
    reasons.push(
      `Missed ${i.priorNoShows} visit${i.priorNoShows > 1 ? "s" : ""} before`,
    );
  }
  if (i.recentCancels >= 2) {
    score += 15;
    reasons.push(`Cancelled ${i.recentCancels} times in 6 months`);
  }
  if (i.leadDays >= 30) {
    score += 20;
    reasons.push(`Booked ${i.leadDays} days ahead`);
  } else if (i.leadDays >= 14) {
    score += 12;
    reasons.push(`Booked ${i.leadDays} days ahead`);
  }
  if (i.firstVisit) {
    score += 10;
    reasons.push("First visit");
  }
  if (i.payAtClinic) {
    score += 8;
    reasons.push("Not paid in advance");
  }
  if (i.priorCompleted >= 3 && !i.priorNoShows) score -= 10;
  if (i.confirmed) {
    score -= 40;
    reasons.push("Confirmed by the patient");
  }
  score = Math.max(0, Math.min(100, score));
  return {
    score,
    level: score >= 45 ? "high" : score >= 25 ? "medium" : "low",
    reasons,
  };
}

const DAY = 86400_000;
const UPCOMING = ["PENDING_CONFIRMATION", "CONFIRMED"] as const;

function scopeWhere(scope: RecallScope): Prisma.AppointmentWhereInput {
  return "clinicId" in scope
    ? {
        OR: [
          { clinicBranch: { clinicId: scope.clinicId } },
          { association: { clinicId: scope.clinicId } },
        ],
      }
    : { doctorProfileId: scope.doctorProfileId };
}

export type RiskVisit = {
  appointmentId: string;
  startsAt: string;
  patientName: string;
  phone: string | null;
  doctorName: string;
  score: number;
  level: RiskLevel;
  reasons: string[];
  confirmed: boolean;
  nudgedAt: string | null;
};

/** Upcoming visits in the next `hours` with their risk, highest first within each day. */
export async function visitsAtRisk(
  db: PrismaClient,
  scope: RecallScope,
  now = new Date(),
  hours = 48,
): Promise<RiskVisit[]> {
  const visits = await db.appointment.findMany({
    where: {
      ...scopeWhere(scope),
      status: { in: [...UPCOMING] },
      startsAt: { gte: now, lt: new Date(now.getTime() + hours * 3600_000) },
    },
    orderBy: { startsAt: "asc" },
    take: 300,
    select: {
      id: true,
      startsAt: true,
      createdAt: true,
      doctorProfileId: true,
      patientUserId: true,
      familyMemberId: true,
      paymentStatus: true,
      patientConfirmedAt: true,
      riskNudgedAt: true,
      patient: { select: { name: true, phone: true } },
      familyMember: { select: { fullName: true } },
      doctor: {
        select: { displayName: true, user: { select: { name: true } } },
      },
    },
  });
  const since = new Date(now.getTime() - 180 * DAY);
  const out: RiskVisit[] = [];
  for (const v of visits) {
    const [hist, cancels, withDoctor] = await Promise.all([
      db.appointment.groupBy({
        by: ["status"],
        where: {
          patientUserId: v.patientUserId,
          familyMemberId: v.familyMemberId,
          startsAt: { lt: now },
          status: { in: ["NO_SHOW", "COMPLETED"] },
        },
        _count: true,
      }),
      db.appointment.count({
        where: {
          patientUserId: v.patientUserId,
          status: "CANCELLED",
          updatedAt: { gte: since },
        },
      }),
      db.appointment.count({
        where: {
          patientUserId: v.patientUserId,
          familyMemberId: v.familyMemberId,
          doctorProfileId: v.doctorProfileId,
          status: "COMPLETED",
        },
      }),
    ]);
    const n = (s: string) => hist.find((h) => h.status === s)?._count ?? 0;
    const r = noShowRisk({
      priorNoShows: n("NO_SHOW"),
      priorCompleted: n("COMPLETED"),
      recentCancels: cancels,
      leadDays: Math.floor(
        (v.startsAt.getTime() - v.createdAt.getTime()) / DAY,
      ),
      firstVisit: withDoctor === 0,
      payAtClinic: v.paymentStatus !== "PAID",
      confirmed: Boolean(v.patientConfirmedAt),
    });
    out.push({
      appointmentId: v.id,
      startsAt: v.startsAt.toISOString(),
      patientName: v.familyMember?.fullName ?? v.patient.name,
      phone: v.patient.phone,
      doctorName: v.doctor.displayName?.trim() || v.doctor.user.name,
      ...r,
      confirmed: Boolean(v.patientConfirmedAt),
      nudgedAt: v.riskNudgedAt?.toISOString() ?? null,
    });
  }
  return out;
}

async function nudge(db: PrismaClient, appointmentId: string, now: Date) {
  const a = await db.appointment.findUniqueOrThrow({
    where: { id: appointmentId },
    select: {
      id: true,
      endsAt: true,
      startsAt: true,
      patientUserId: true,
      doctor: {
        select: { displayName: true, user: { select: { name: true } } },
      },
    },
  });
  const doc = a.doctor.displayName?.trim() || a.doctor.user.name;
  await notifyUser(
    db,
    {
      userId: a.patientUserId,
      kind: "appointment",
      title: "Please confirm your visit",
      body: `${/^dr\.?\s/i.test(doc) ? doc : `Dr ${doc}`}, ${formatIstDateTime(a.startsAt)}. Tap to confirm, or cancel so someone else can have the slot.`,
      href: visitActionLink(a, ""),
    },
    { now },
  );
  await db.appointment.update({
    where: { id: a.id },
    data: { riskNudgedAt: now },
  });
}

/** Front desk asks one patient to confirm. Once per visit. */
export async function sendConfirmNudge(
  db: PrismaClient,
  scope: RecallScope,
  appointmentId: string,
  now = new Date(),
) {
  const v = await db.appointment.findFirst({
    where: { id: appointmentId, ...scopeWhere(scope) },
    select: {
      id: true,
      status: true,
      startsAt: true,
      patientConfirmedAt: true,
      riskNudgedAt: true,
    },
  });
  if (!v) throw new AuthorizationError("NOT_FOUND", "Visit not found.", 404);
  if (
    !(UPCOMING as readonly string[]).includes(v.status) ||
    v.startsAt <= now
  ) {
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Only an upcoming visit can be confirmed.",
      400,
    );
  }
  if (v.patientConfirmedAt)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "The patient has already confirmed.",
      400,
    );
  if (v.riskNudgedAt)
    throw new AuthorizationError(
      "RECALL_RECENT",
      "Already asked to confirm.",
      429,
    );
  await nudge(db, v.id, now);
  return { nudgedAt: now.toISOString() };
}

/** Sweep: high-risk, unconfirmed visits starting in 2–6 hours get one automatic "please confirm". */
export async function sendNoShowGuard(db: PrismaClient, now = new Date()) {
  const visits = await db.appointment.findMany({
    where: {
      status: "CONFIRMED",
      patientConfirmedAt: null,
      riskNudgedAt: null,
      startsAt: {
        gte: new Date(now.getTime() + 2 * 3600_000),
        lt: new Date(now.getTime() + 6 * 3600_000),
      },
    },
    select: { id: true, doctorProfileId: true, startsAt: true },
    take: 500,
  });
  let sent = 0;
  const ids = new Set(visits.map((v) => v.id));
  for (const doctorProfileId of new Set(visits.map((v) => v.doctorProfileId))) {
    for (const r of await visitsAtRisk(db, { doctorProfileId }, now, 6)) {
      if (!ids.has(r.appointmentId) || r.level !== "high") continue;
      await nudge(db, r.appointmentId, now);
      sent += 1;
    }
  }
  return { noShowNudges: sent };
}
