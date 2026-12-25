import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { cancelVisit, rescheduleVisit, slotsForChange } from "../appointments/changes";
import { istDateString, istDayRange, istMinuteOfDay } from "./dates";
import { notifyUser } from "./inbox";

/* ---------------- Take a break ---------------- */

export const BREAK_MINUTES = [10, 15, 30, 45, 60] as const;
export const BREAK_REASONS = {
  emergency: "Emergency",
  ward: "Called to ward / OT",
  personal: "Personal",
  lunch: "Lunch / tea",
} as const;
export type BreakReason = keyof typeof BREAK_REASONS;

/** While on an open-ended break, slots this far ahead are kept off the booking page. */
const OPEN_BREAK_HIDE_MIN = 60;

type BreakFields = { breakStartedAt: Date | null; breakUntil: Date | null; breakReason: string | null };

export type BreakState = {
  startedAt: string;
  /** null = "until I'm back". */
  until: string | null;
  reason: BreakReason | null;
  reasonLabel: string | null;
};

/** The doctor's break if it is still running (timed: until it ends; open: until the IST day ends). */
export function activeBreak(d: BreakFields, now = new Date()): BreakState | null {
  if (!d.breakStartedAt) return null;
  if (d.breakUntil) {
    if (d.breakUntil <= now) return null;
  } else if (istDateString(d.breakStartedAt) !== istDateString(now)) {
    return null;
  }
  const reason = d.breakReason && d.breakReason in BREAK_REASONS ? (d.breakReason as BreakReason) : null;
  return {
    startedAt: d.breakStartedAt.toISOString(),
    until: d.breakUntil?.toISOString() ?? null,
    reason,
    reasonLabel: reason ? BREAK_REASONS[reason] : null,
  };
}

/** Booking slots that start before this time are hidden while the break runs. */
export function breakHidesUntil(b: BreakState, now = new Date()): Date {
  return b.until ? new Date(b.until) : new Date(now.getTime() + OPEN_BREAK_HIDE_MIN * 60_000);
}

const clock = (d: Date) =>
  d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

const doctorSelect = {
  id: true,
  userId: true,
  displayName: true,
  breakStartedAt: true,
  breakUntil: true,
  breakReason: true,
  user: { select: { name: true } },
} as const;

/**
 * The doctor whose break is being changed, and who is changing it: the doctor
 * (no id needed), a member of a clinic the doctor works with, or an admin.
 */
export async function doctorForBreak(db: PrismaClient, actorUserId: string, doctorProfileId?: string | null) {
  const doctor = doctorProfileId
    ? await db.doctorProfile.findUnique({ where: { id: doctorProfileId }, select: doctorSelect })
    : await db.doctorProfile.findUnique({ where: { userId: actorUserId }, select: doctorSelect });
  if (!doctor) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor not found.", 404);
  if (doctor.userId === actorUserId) return doctor;
  // Clinic members: doctors linked to their clinic, or seeing patients at its branches (as on the front desk).
  const clinicIds = (await db.clinicMembership.findMany({ where: { userId: actorUserId }, select: { clinicId: true } })).map((m) => m.clinicId);
  if (clinicIds.length) {
    const linked =
      (await db.clinicDoctorAssociation.findFirst({
        where: { doctorProfileId: doctor.id, clinicId: { in: clinicIds } },
        select: { id: true },
      })) ??
      (await db.appointment.findFirst({
        where: { doctorProfileId: doctor.id, clinicBranch: { clinicId: { in: clinicIds } } },
        select: { id: true },
      }));
    if (linked) return doctor;
  }
  const admin = await db.userRole.findFirst({ where: { userId: actorUserId, role: "SUPER_ADMIN" }, select: { id: true } });
  if (admin) return doctor;
  throw new AuthorizationError("FORBIDDEN", "You cannot change this doctor's break.", 403);
}

const nameOf = (d: { displayName: string | null; user: { name: string } }) => d.displayName?.trim() || d.user.name;

export async function getBreak(db: PrismaClient, actorUserId: string, doctorProfileId?: string | null, now = new Date()) {
  const doctor = await doctorForBreak(db, actorUserId, doctorProfileId);
  return { doctorProfileId: doctor.id, break: activeBreak(doctor, now) };
}

/**
 * Start a short break: `minutes` from BREAK_MINUTES, or null for "until I'm back".
 * Patients due during the break (or the next hour, for an open break) get a gentle notice.
 */
export async function startBreak(
  db: PrismaClient,
  actorUserId: string,
  input: { doctorProfileId?: string | null; minutes: number | null; reason?: string | null },
  now = new Date(),
): Promise<{ break: BreakState; notified: number; affected: { id: string; name: string; startsAt: string }[] }> {
  const doctor = await doctorForBreak(db, actorUserId, input.doctorProfileId);
  const minutes = input.minutes == null ? null : Number(input.minutes);
  if (minutes != null && !(BREAK_MINUTES as readonly number[]).includes(minutes)) {
    throw new AuthorizationError("VALIDATION_ERROR", "Choose 10, 15, 30, 45 or 60 minutes, or until you're back.", 400);
  }
  const reason = input.reason && input.reason in BREAK_REASONS ? (input.reason as BreakReason) : null;
  const until = minutes ? new Date(now.getTime() + minutes * 60_000) : null;
  const updated = await db.doctorProfile.update({
    where: { id: doctor.id },
    data: { breakStartedAt: now, breakUntil: until, breakReason: reason },
    select: { breakStartedAt: true, breakUntil: true, breakReason: true },
  });
  const state = activeBreak(updated, now)!;

  const windowEnd = until ?? new Date(now.getTime() + OPEN_BREAK_HIDE_MIN * 60_000);
  const appts = await db.appointment.findMany({
    where: {
      doctorProfileId: doctor.id,
      status: { in: ["CONFIRMED", "CHECKED_IN"] },
      startsAt: { gte: new Date(now.getTime() - 30 * 60_000), lt: windowEnd },
    },
    orderBy: { startsAt: "asc" },
    select: { id: true, startsAt: true, patientUserId: true, patient: { select: { name: true } }, familyMember: { select: { fullName: true } } },
  });
  const name = nameOf(doctor);
  const patients = [...new Set(appts.map((a) => a.patientUserId))];
  for (const userId of patients) {
    await notifyUser(
      db,
      {
        userId,
        kind: "running_late",
        title: `${name} has stepped away for a short while`,
        body: until
          ? `Expected back around ${clock(until)}. Your visit may start a little later. No need to rebook.`
          : "Your visit may start a little later. We'll let you know when the doctor is back. No need to rebook.",
        href: "/patient/appointments",
      },
      { now },
    ).catch(() => undefined);
  }
  await db.auditLog
    .create({
      data: {
        actorId: actorUserId,
        action: "doctor.break_started",
        entityType: "doctor_profile",
        entityId: doctor.id,
        metadata: { minutes, reason, notified: patients.length },
      },
    })
    .catch(() => undefined);
  return {
    break: state,
    notified: patients.length,
    affected: appts.map((a) => ({ id: a.id, name: a.familyMember?.fullName ?? a.patient.name, startsAt: a.startsAt.toISOString() })),
  };
}

/** End the break now ("I'm back"). Patients due in the next two hours hear that the doctor is back. */
export async function endBreak(
  db: PrismaClient,
  actorUserId: string,
  input: { doctorProfileId?: string | null } = {},
  now = new Date(),
): Promise<{ ended: boolean; notified: number }> {
  const doctor = await doctorForBreak(db, actorUserId, input.doctorProfileId);
  const was = activeBreak(doctor, now);
  await db.doctorProfile.update({
    where: { id: doctor.id },
    data: { breakStartedAt: null, breakUntil: null, breakReason: null },
  });
  if (!was) return { ended: false, notified: 0 };
  const appts = await db.appointment.findMany({
    where: {
      doctorProfileId: doctor.id,
      status: { in: ["CONFIRMED", "CHECKED_IN"] },
      startsAt: { gte: new Date(now.getTime() - 30 * 60_000), lt: new Date(now.getTime() + 2 * 3_600_000) },
    },
    select: { patientUserId: true },
  });
  const patients = [...new Set(appts.map((a) => a.patientUserId))];
  const name = nameOf(doctor);
  for (const userId of patients) {
    await notifyUser(
      db,
      { userId, kind: "running_late", title: `${name} is back`, body: "Your visit is going ahead. Please be at the clinic on time.", href: "/patient/appointments" },
      { now, push: false },
    ).catch(() => undefined);
  }
  await db.auditLog
    .create({ data: { actorId: actorUserId, action: "doctor.break_ended", entityType: "doctor_profile", entityId: doctor.id, metadata: { notified: patients.length } } })
    .catch(() => undefined);
  return { ended: true, notified: patients.length };
}

/* ---------------- Visits caught by time off ---------------- */

export type AffectedVisit = {
  id: string;
  name: string;
  startsAt: string;
  status: string;
  place: string | null;
  why: string;
};

/**
 * Upcoming visits (next 14 days) that now fall in time the doctor blocked:
 * a closed day, outside a shortened day's open hours, or inside the current break.
 */
export async function listAffectedVisits(db: PrismaClient, doctorUserId: string, now = new Date()): Promise<AffectedVisit[]> {
  const doctor = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: { id: true, breakStartedAt: true, breakUntil: true, breakReason: true },
  });
  if (!doctor) return [];
  const horizon = istDayRange(istDateString(now, 13)).end;
  const visits = await db.appointment.findMany({
    where: { doctorProfileId: doctor.id, status: { in: ["CONFIRMED", "PENDING_CONFIRMATION"] }, startsAt: { gte: now, lt: horizon } },
    orderBy: { startsAt: "asc" },
    take: 300,
    select: {
      id: true,
      startsAt: true,
      status: true,
      practiceLocationId: true,
      associationId: true,
      patient: { select: { name: true } },
      familyMember: { select: { fullName: true } },
      clinicBranch: { select: { name: true } },
      practiceLocation: { select: { name: true } },
    },
  });
  if (!visits.length) return [];
  const exceptions = await db.scheduleException.findMany({
    where: { doctorProfileId: doctor.id, date: { gte: new Date(`${istDateString(now)}T00:00:00.000Z`) } },
    select: { date: true, isClosed: true, startMinute: true, endMinute: true, reason: true, practiceLocationId: true, associationId: true },
  });
  const brk = activeBreak(doctor, now);
  const breakEnd = brk ? breakHidesUntil(brk, now) : null;
  const out: AffectedVisit[] = [];
  for (const v of visits) {
    const day = istDateString(v.startsAt);
    const minute = istMinuteOfDay(v.startsAt);
    const hit = exceptions.find((e) => {
      if (e.date.toISOString().slice(0, 10) !== day) return false;
      const applies =
        (!e.practiceLocationId && !e.associationId) ||
        (e.practiceLocationId && e.practiceLocationId === v.practiceLocationId) ||
        (e.associationId && e.associationId === v.associationId);
      if (!applies) return false;
      if (e.isClosed) return true;
      if (e.startMinute == null || e.endMinute == null) return false;
      return minute < e.startMinute || minute >= e.endMinute;
    });
    let why: string | null = hit ? hit.reason?.trim() || (hit.isClosed ? "Day blocked" : "Outside shortened hours") : null;
    if (!why && breakEnd && v.startsAt < breakEnd) why = brk?.reasonLabel ? `On a break: ${brk.reasonLabel}` : "On a break";
    if (why) {
      out.push({
        id: v.id,
        name: v.familyMember?.fullName ?? v.patient.name,
        startsAt: v.startsAt.toISOString(),
        status: v.status,
        place: v.clinicBranch?.name ?? v.practiceLocation?.name ?? null,
        why,
      });
    }
  }
  return out;
}

export type BulkChangeResult = { id: string; ok: boolean; startsAt?: string; message?: string };

/** Earliest free slot (same doctor and place) from the visit's day, or today, over the next 14 days. */
async function nextFreeSlot(db: PrismaClient, actorUserId: string, appointmentId: string, from: Date, now: Date) {
  const start = from > now ? from : now;
  for (let i = 0; i < 14; i++) {
    const date = istDateString(start, i);
    const { slots } = await slotsForChange(db, actorUserId, appointmentId, date);
    const pick = slots.find((s) => new Date(s.startsAt) > now);
    if (pick) return pick.startsAt;
  }
  return null;
}

/**
 * Move each visit to the next free time, or cancel each with a full refund.
 * Each patient is told by the usual change messages. One failure does not stop the rest.
 */
export async function changeAffectedVisits(
  db: PrismaClient,
  actorUserId: string,
  input: { ids: string[]; action: "move_next" | "cancel"; note?: string | null },
  now = new Date(),
): Promise<{ results: BulkChangeResult[]; done: number }> {
  const ids = [...new Set(input.ids.filter((x) => typeof x === "string"))].slice(0, 100);
  if (!ids.length) throw new AuthorizationError("VALIDATION_ERROR", "Pick at least one visit.", 400);
  const note = input.note?.trim().slice(0, 200) || null;
  const results: BulkChangeResult[] = [];
  for (const id of ids) {
    try {
      if (input.action === "cancel") {
        await cancelVisit(db, actorUserId, id, { reasonCode: "doctor_unavailable", reason: note });
        results.push({ id, ok: true });
      } else {
        const visit = await db.appointment.findUnique({ where: { id }, select: { startsAt: true } });
        if (!visit) throw new AuthorizationError("APPOINTMENT_NOT_FOUND", "Visit not found.", 404);
        const to = await nextFreeSlot(db, actorUserId, id, visit.startsAt, now);
        if (!to) {
          results.push({ id, ok: false, message: "No free time in the next 14 days." });
          continue;
        }
        await rescheduleVisit(db, actorUserId, id, { startsAt: to, reason: note ?? "Doctor unavailable at the booked time" }, now);
        results.push({ id, ok: true, startsAt: to });
      }
    } catch (error) {
      results.push({ id, ok: false, message: error instanceof Error ? error.message : "Could not change this visit." });
    }
  }
  return { results, done: results.filter((r) => r.ok).length };
}
