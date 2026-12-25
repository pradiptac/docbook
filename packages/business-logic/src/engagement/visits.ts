import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { istDateString, istDayRange } from "./dates";
import { addInboxItem, notifyUser } from "./inbox";
import { plainVisitSummary } from "./visit-plain";

export type IntakeInput = {
  symptoms?: string | null;
  sinceWhen?: string | null;
  allergies?: string | null;
  currentMedicines?: string | null;
  notes?: string | null;
};

const clip = (v: unknown, n = 600) => (typeof v === "string" ? v.trim().slice(0, n) || null : null);

async function patientAppointment(db: PrismaClient, userId: string, appointmentId: string) {
  const appt = await db.appointment.findFirst({
    where: { id: appointmentId, patientUserId: userId },
    include: {
      intake: true,
      doctor: { select: { slug: true, displayName: true, userId: true, user: { select: { name: true } } } },
    },
  });
  if (!appt) throw new AuthorizationError("NOT_FOUND", "Appointment not found.", 404);
  return appt;
}

export async function getIntake(db: PrismaClient, userId: string, appointmentId: string) {
  const appt = await patientAppointment(db, userId, appointmentId);
  return {
    appointmentId: appt.id,
    startsAt: appt.startsAt.toISOString(),
    status: appt.status,
    doctorName: appt.doctor.displayName?.trim() || appt.doctor.user.name,
    intake: appt.intake,
  };
}

/** Patient saves the pre-visit form; the doctor sees it in the workspace. */
export async function saveIntake(db: PrismaClient, userId: string, appointmentId: string, input: IntakeInput) {
  const appt = await patientAppointment(db, userId, appointmentId);
  if (!["CONFIRMED", "CHECKED_IN", "HELD"].includes(appt.status)) {
    throw new AuthorizationError("INVALID_STATE", "Check-in is open only before the visit.", 409);
  }
  const data = {
    symptoms: clip(input.symptoms, 1000),
    sinceWhen: clip(input.sinceWhen, 80),
    allergies: clip(input.allergies, 300),
    currentMedicines: clip(input.currentMedicines, 600),
    notes: clip(input.notes, 600),
  };
  const first = !appt.intake;
  const row = await db.preVisitIntake.upsert({
    where: { appointmentId },
    create: { appointmentId, ...data },
    update: data,
  });
  if (first && appt.doctor.userId !== userId) {
    await addInboxItem(db, {
      userId: appt.doctor.userId,
      kind: "appointment",
      title: "Pre-visit check-in received",
      body: data.symptoms?.slice(0, 120) ?? "A patient shared details before their visit.",
      href: `/doctor/consult/${appointmentId}`,
    });
  }
  return row;
}

/** "You are 3rd, about 20 min" for a patient's visit today. */
export async function queuePosition(
  db: PrismaClient,
  userId: string,
  appointmentId: string,
  now = new Date(),
): Promise<{ ahead: number; etaMin: number; runningLateMin: number | null } | null> {
  const appt = await db.appointment.findFirst({
    where: { id: appointmentId, patientUserId: userId, status: { in: ["CONFIRMED", "CHECKED_IN"] } },
    include: {
      doctor: { select: { id: true, appointmentDurationMin: true, runningLateMin: true, runningLateUntil: true } },
    },
  });
  if (!appt) return null;
  const today = istDateString(now);
  if (istDateString(appt.startsAt) !== today) return null;
  const { start } = istDayRange(today);
  const ahead = await db.appointment.count({
    where: {
      doctorProfileId: appt.doctorProfileId,
      id: { not: appt.id },
      startsAt: { gte: start, lt: appt.startsAt },
      status: { in: ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"] },
    },
  });
  const late =
    appt.doctor.runningLateMin && appt.doctor.runningLateUntil && appt.doctor.runningLateUntil > now
      ? appt.doctor.runningLateMin
      : null;
  const slot = appt.doctor.appointmentDurationMin ?? 15;
  const byClock = Math.max(0, Math.round((appt.startsAt.getTime() - now.getTime()) / 60000));
  const byQueue = ahead * Math.min(slot, 20);
  return { ahead, etaMin: Math.max(byClock, byQueue) + (late ?? 0), runningLateMin: late };
}

/* ---------- After the visit (P8) ---------- */

export async function visitSummary(db: PrismaClient, userId: string, appointmentId: string) {
  const appt = await db.appointment.findFirst({
    where: { id: appointmentId, patientUserId: userId },
    include: {
      doctor: {
        select: {
          slug: true,
          displayName: true,
          user: { select: { name: true } },
          specialities: { take: 1, select: { speciality: { select: { name: true } } } },
        },
      },
      visitNote: true,
      prescription: { include: { items: { orderBy: { sortOrder: "asc" } } } },
      review: { select: { id: true, rating: true } },
      familyMember: { select: { fullName: true } },
      clinicBranch: { select: { name: true, city: true } },
      practiceLocation: { select: { name: true, city: true } },
    },
  });
  if (!appt) throw new AuthorizationError("NOT_FOUND", "Visit not found.", 404);
  const followUp = await db.followUp.findFirst({
    where: { appointmentId, status: "OPEN" },
    select: { id: true, dueDate: true, note: true },
  });
  const reminders = appt.prescription
    ? await db.medicineReminder.count({
        where: { userId, prescriptionItemId: { in: appt.prescription.items.map((i) => i.id) } },
      })
    : 0;
  return {
    id: appt.id,
    status: appt.status,
    startsAt: appt.startsAt.toISOString(),
    patientName: appt.familyMember?.fullName ?? null,
    place: appt.clinicBranch ?? appt.practiceLocation ?? null,
    doctor: {
      slug: appt.doctor.slug,
      name: appt.doctor.displayName?.trim() || appt.doctor.user.name,
      speciality: appt.doctor.specialities[0]?.speciality.name ?? null,
    },
    note: appt.visitNote
      ? {
          chiefComplaint: appt.visitNote.chiefComplaint,
          assessment: appt.visitNote.assessment,
          plan: appt.visitNote.plan,
          vitals: (appt.visitNote.vitalsJson as Record<string, string | number> | null) ?? null,
        }
      : null,
    prescription: appt.prescription
      ? { id: appt.prescription.id, notes: appt.prescription.notes, items: appt.prescription.items }
      : null,
    remindersOn: reminders > 0,
    followUp: followUp ? { dueDate: followUp.dueDate.toISOString().slice(0, 10), note: followUp.note } : null,
    reviewed: Boolean(appt.review),
    feeling: appt.feelingResponse,
    feelingNote: appt.feelingNote,
    /** Plan D: "In short", the visit in plain words (completed visits only). */
    plain:
      appt.status === "COMPLETED"
        ? plainVisitSummary({
            note: appt.visitNote,
            items: appt.prescription?.items ?? [],
            prescriptionNotes: appt.prescription?.notes ?? null,
            followUp: followUp ? { dueDate: followUp.dueDate.toISOString().slice(0, 10), note: followUp.note } : null,
          })
        : null,
  };
}

export const FEELINGS = ["better", "same", "worse"] as const;

export async function answerFeeling(
  db: PrismaClient,
  userId: string,
  appointmentId: string,
  feeling: string,
  note?: string | null,
): Promise<{ ok: true }> {
  if (!FEELINGS.includes(feeling as (typeof FEELINGS)[number])) {
    throw new AuthorizationError("VALIDATION_ERROR", "Choose better, same or worse.", 400);
  }
  const appt = await db.appointment.findFirst({
    where: { id: appointmentId, patientUserId: userId, status: "COMPLETED" },
    include: { doctor: { select: { userId: true } }, patient: { select: { name: true } }, familyMember: { select: { fullName: true } } },
  });
  if (!appt) throw new AuthorizationError("NOT_FOUND", "Visit not found.", 404);
  // Plan D4: alert the doctor whenever the answer turns to "worse", not only the first time.
  const turnedWorse = feeling === "worse" && appt.feelingResponse !== "worse";
  const cleanNote = feeling === "worse" ? (note ?? "").trim().slice(0, 300) || null : null;
  const noteChanged = feeling === "worse" && cleanNote !== null && cleanNote !== appt.feelingNote;
  await db.appointment.update({
    where: { id: appt.id },
    data: {
      feelingResponse: feeling,
      feelingAnsweredAt: new Date(),
      // Keep an earlier note when the patient only taps "worse" again.
      feelingNote: feeling === "worse" ? (cleanNote ?? appt.feelingNote) : null,
      // A new "worse" (or a new note) goes back on the doctor's list.
      ...(turnedWorse || noteChanged ? { feelingSeenAt: null } : {}),
    },
  });
  if (turnedWorse || noteChanged) {
    const who = appt.familyMember?.fullName ?? appt.patient.name;
    await notifyUser(db, {
      userId: appt.doctor.userId,
      kind: "health",
      title: `${who} is not feeling better`,
      body: cleanNote
        ? `After the visit they wrote: "${cleanNote.slice(0, 160)}"`
        : "They answered the after-visit check-in. You may want to suggest a follow-up.",
      href: "/doctor/outcomes#needs-look",
    });
  }
  return { ok: true };
}

/** Sweep: pre-visit nudge (~24h before) and "how are you feeling?" three days after. */
export async function sendVisitNudges(
  db: PrismaClient,
  now = new Date(),
): Promise<{ intakeNudges: number; feelingChecks: number }> {
  let intakeNudges = 0;
  let feelingChecks = 0;
  const upcoming = await db.appointment.findMany({
    where: {
      status: "CONFIRMED",
      intakeNudgedAt: null,
      intake: null,
      startsAt: { gte: new Date(now.getTime() + 2 * 3600_000), lte: new Date(now.getTime() + 26 * 3600_000) },
    },
    include: { doctor: { select: { displayName: true, user: { select: { name: true } } } } },
    take: 300,
  });
  for (const a of upcoming) {
    await notifyUser(
      db,
      {
        userId: a.patientUserId,
        kind: "appointment",
        title: "Check in before your visit",
        body: `Tell ${a.doctor.displayName?.trim() || a.doctor.user.name} about your symptoms and medicines. It takes a minute.`,
        href: `/patient/check-in/${a.id}`,
      },
      { now },
    );
    await db.appointment.update({ where: { id: a.id }, data: { intakeNudgedAt: now } });
    intakeNudges += 1;
  }
  const done = await db.appointment.findMany({
    where: {
      status: "COMPLETED",
      feelingCheckSentAt: null,
      completedAt: { lte: new Date(now.getTime() - 3 * 86400_000), gte: new Date(now.getTime() - 10 * 86400_000) },
    },
    include: { doctor: { select: { displayName: true, user: { select: { name: true } } } } },
    take: 300,
  });
  for (const a of done) {
    await notifyUser(
      db,
      {
        userId: a.patientUserId,
        kind: "health",
        title: "How are you feeling?",
        body: `It's been a few days since your visit with ${a.doctor.displayName?.trim() || a.doctor.user.name}. Let us know in one tap.`,
        href: `/patient/visit/${a.id}`,
      },
      { now },
    );
    await db.appointment.update({ where: { id: a.id }, data: { feelingCheckSentAt: now } });
    feelingChecks += 1;
  }
  return { intakeNudges, feelingChecks };
}
