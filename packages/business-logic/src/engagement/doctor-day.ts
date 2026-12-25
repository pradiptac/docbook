import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { dateOnly, istDateString, istDayRange, istMinuteOfDay } from "./dates";
import { notifyUser } from "./inbox";

async function doctorForUser(db: PrismaClient, userId: string) {
  const doctor = await db.doctorProfile.findUnique({
    where: { userId },
    select: {
      id: true,
      slug: true,
      displayName: true,
      runningLateMin: true,
      runningLateUntil: true,
      user: { select: { name: true } },
    },
  });
  if (!doctor) {
    throw new AuthorizationError("DOCTOR_NOT_FOUND", "Start doctor onboarding first.", 404);
  }
  return doctor;
}

/** Current delay in minutes, or null once it has lapsed. */
export function activeRunningLate(
  d: { runningLateMin: number | null; runningLateUntil: Date | null },
  now = new Date(),
): number | null {
  if (!d.runningLateMin || !d.runningLateUntil) return null;
  return d.runningLateUntil > now ? d.runningLateMin : null;
}

export const RUNNING_LATE_CHOICES = [15, 30, 45, 60, 90] as const;

/** The doctor's current "running late" notice: minutes and when it lapses, or nulls. */
export async function getRunningLate(
  db: PrismaClient,
  doctorUserId: string,
  now = new Date(),
): Promise<{ minutes: number | null; until: string | null }> {
  const doctor = await doctorForUser(db, doctorUserId);
  const minutes = activeRunningLate(doctor, now);
  return { minutes, until: minutes ? doctor.runningLateUntil!.toISOString() : null };
}

/**
 * Doctor is running late by `minutes` (or on time again with null). The notice
 * lasts until the end of the IST day; patients with a visit later today get an
 * inbox item and a push.
 */
export async function setRunningLate(
  db: PrismaClient,
  doctorUserId: string,
  minutes: number | null,
  now = new Date(),
): Promise<{ minutes: number | null; notified: number }> {
  return applyRunningLate(db, await doctorForUser(db, doctorUserId), minutes, now);
}

/**
 * Plan G1: the same notice set for a doctor by someone else, such as the
 * clinic front desk (any of the doctor's clinics) or an admin.
 */
export async function setRunningLateFor(
  db: PrismaClient,
  actorUserId: string,
  doctorProfileId: string,
  minutes: number | null,
  now = new Date(),
): Promise<{ minutes: number | null; notified: number }> {
  const { doctorForBreak } = await import("./breaks");
  const allowed = await doctorForBreak(db, actorUserId, doctorProfileId);
  const doctor = await db.doctorProfile.findUnique({
    where: { id: allowed.id },
    select: { id: true, slug: true, displayName: true, runningLateMin: true, runningLateUntil: true, user: { select: { name: true } } },
  });
  return applyRunningLate(db, doctor!, minutes, now);
}

async function applyRunningLate(
  db: PrismaClient,
  doctor: Awaited<ReturnType<typeof doctorForUser>>,
  minutes: number | null,
  now: Date,
): Promise<{ minutes: number | null; notified: number }> {
  const mins = minutes == null ? null : Math.round(Number(minutes));
  if (mins != null && (!Number.isFinite(mins) || mins < 5 || mins > 240)) {
    throw new AuthorizationError("VALIDATION_ERROR", "Choose 5 to 240 minutes.", 400);
  }
  const { end } = istDayRange(istDateString(now));
  await db.doctorProfile.update({
    where: { id: doctor.id },
    data: { runningLateMin: mins, runningLateUntil: mins ? end : null },
  });
  const appts = await db.appointment.findMany({
    where: {
      doctorProfileId: doctor.id,
      // Booked patients still to come, and those already waiting (Plan G1).
      status: { in: ["CONFIRMED", "CHECKED_IN"] },
      startsAt: { gt: new Date(now.getTime() - 60 * 60_000), lt: end },
    },
    select: { patientUserId: true },
  });
  const name = doctor.displayName?.trim() || doctor.user.name;
  const patients = [...new Set(appts.map((a) => a.patientUserId))];
  for (const userId of patients) {
    await notifyUser(
      db,
      mins
        ? {
            userId,
            kind: "running_late",
            title: `${name} is running about ${mins} min late`,
            body: "Your visit today may start later than booked. No need to rebook; your live place in the queue keeps updating.",
            href: "/patient/appointments",
          }
        : {
            userId,
            kind: "running_late",
            title: `${name} is back on time`,
            body: "Please arrive at your booked time.",
            href: "/patient/appointments",
          },
      { now },
    );
  }
  return { minutes: mins, notified: patients.length };
}

export type QuickBlockPreset = "rest_of_today" | "today" | "tomorrow" | "next_7_days";

/**
 * One-tap availability: close today (or from now), tomorrow, or the next week.
 * Creates closed (or partial) schedule exceptions for every location; existing
 * bookings are untouched and listed so the doctor can call or reschedule.
 */
export async function quickBlock(
  db: PrismaClient,
  doctorUserId: string,
  preset: QuickBlockPreset,
  reason?: string | null,
  now = new Date(),
): Promise<{ dates: string[]; affectedAppointments: number }> {
  const doctor = await doctorForUser(db, doctorUserId);
  const note = reason?.trim().slice(0, 120) || "Not available";
  const plan: { date: string; startMinute: number | null }[] = [];
  if (preset === "rest_of_today") {
    const start = Math.min(1439, Math.ceil(istMinuteOfDay(now) / 15) * 15);
    plan.push({ date: istDateString(now), startMinute: start });
  } else if (preset === "today") {
    plan.push({ date: istDateString(now), startMinute: null });
  } else if (preset === "tomorrow") {
    plan.push({ date: istDateString(now, 1), startMinute: null });
  } else if (preset === "next_7_days") {
    for (let i = 0; i < 7; i++) plan.push({ date: istDateString(now, i), startMinute: null });
  } else {
    throw new AuthorizationError("VALIDATION_ERROR", "Unknown choice.", 400);
  }

  for (const p of plan) {
    const date = dateOnly(p.date);
    // Replace any whole-doctor exception for that day.
    await db.scheduleException.deleteMany({
      where: { doctorProfileId: doctor.id, date, practiceLocationId: null, associationId: null },
    });
    if (p.startMinute == null) {
      await db.scheduleException.create({
        data: { doctorProfileId: doctor.id, date, isClosed: true, reason: note },
      });
    } else {
      // Partial: open only before `startMinute`.
      await db.scheduleException.create({
        data: {
          doctorProfileId: doctor.id,
          date,
          isClosed: p.startMinute <= 0,
          startMinute: p.startMinute <= 0 ? null : 0,
          endMinute: p.startMinute <= 0 ? null : p.startMinute,
          reason: note,
        },
      });
    }
  }

  const first = plan[0]!;
  const last = plan[plan.length - 1]!;
  const from =
    first.startMinute != null ? now : istDayRange(first.date).start;
  const to = istDayRange(last.date).end;
  const affectedAppointments = await db.appointment.count({
    where: {
      doctorProfileId: doctor.id,
      status: "CONFIRMED",
      startsAt: { gte: from, lt: to },
    },
  });
  return { dates: plan.map((p) => p.date), affectedAppointments };
}
