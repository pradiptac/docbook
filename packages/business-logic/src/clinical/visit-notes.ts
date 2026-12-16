import type { Prisma, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { hasFeature } from "../subscriptions/service";

export type VisitNoteInput = {
  chiefComplaint?: string;
  examination?: string;
  assessment?: string;
  plan?: string;
  vitalsJson?: Record<string, unknown>;
};

async function assertCanWriteNote(
  db: PrismaClient,
  appointmentId: string,
  authorUserId: string,
) {
  const appt = await db.appointment.findUnique({
    where: { id: appointmentId },
    include: {
      doctor: { select: { id: true, userId: true } },
      clinicBranch: { select: { clinicId: true } },
      association: { select: { clinicId: true } },
    },
  });
  if (!appt) {
    throw new AuthorizationError("NOT_FOUND", "Appointment not found.", 404);
  }

  const isDoctor = appt.doctor.userId === authorUserId;
  let isClinicStaff = false;
  const clinicId = appt.clinicBranch?.clinicId ?? appt.association?.clinicId;
  if (clinicId) {
    const membership = await db.clinicMembership.findFirst({
      where: { clinicId, userId: authorUserId },
    });
    isClinicStaff = Boolean(membership);
  }

  if (!isDoctor && !isClinicStaff) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "Only the treating doctor or clinic staff can write visit notes.",
      403,
    );
  }

  if (isDoctor) {
    const ok = await hasFeature(
      db,
      { kind: "doctor", doctorProfileId: appt.doctor.id },
      "visit_notes",
    );
    if (!ok) {
      throw new AuthorizationError(
        "PLAN_FEATURE_REQUIRED",
        "Visit notes require a plan with visit_notes enabled.",
        402,
      );
    }
  } else if (clinicId) {
    const ok = await hasFeature(
      db,
      { kind: "clinic", clinicId },
      "visit_notes",
    );
    if (!ok) {
      throw new AuthorizationError(
        "PLAN_FEATURE_REQUIRED",
        "Visit notes require a clinic plan with visit_notes enabled.",
        402,
      );
    }
  }

  return appt;
}

export async function upsertVisitNote(
  db: PrismaClient,
  authorUserId: string,
  appointmentId: string,
  input: VisitNoteInput,
) {
  await assertCanWriteNote(db, appointmentId, authorUserId);
  const row = await db.visitNote.upsert({
    where: { appointmentId },
    create: {
      appointmentId,
      authorUserId,
      chiefComplaint: input.chiefComplaint ?? null,
      examination: input.examination ?? null,
      assessment: input.assessment ?? null,
      plan: input.plan ?? null,
      vitalsJson: (input.vitalsJson as Prisma.InputJsonValue) ?? undefined,
    },
    update: {
      chiefComplaint: input.chiefComplaint ?? null,
      examination: input.examination ?? null,
      assessment: input.assessment ?? null,
      plan: input.plan ?? null,
      vitalsJson: (input.vitalsJson as Prisma.InputJsonValue) ?? undefined,
    },
  });
  return row;
}

export async function getVisitNoteForUser(
  db: PrismaClient,
  userId: string,
  appointmentId: string,
) {
  const appt = await db.appointment.findUnique({
    where: { id: appointmentId },
    include: {
      visitNote: true,
      doctor: { select: { userId: true } },
      clinicBranch: { select: { clinicId: true } },
    },
  });
  if (!appt) {
    throw new AuthorizationError("NOT_FOUND", "Appointment not found.", 404);
  }
  const isPatient = appt.patientUserId === userId;
  const isDoctor = appt.doctor.userId === userId;
  let isStaff = false;
  if (appt.clinicBranch?.clinicId) {
    isStaff = Boolean(
      await db.clinicMembership.findFirst({
        where: { clinicId: appt.clinicBranch.clinicId, userId },
      }),
    );
  }
  if (!isPatient && !isDoctor && !isStaff) {
    throw new AuthorizationError("FORBIDDEN", "Not allowed.", 403);
  }
  return appt.visitNote;
}
