import type { PrismaClient } from "@docbook/database";
import type { BookForPatientInput } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { canActForDoctor } from "../doctors/assistants";
import { resolveOrCreatePatient } from "./queue";
import { appointmentInclude, confirmHold, createHold } from "./service";

/**
 * Book a future visit on a patient's behalf (phone call, front desk, PA).
 * Allowed for the doctor, the doctor's assistant with "booking", and any
 * owner or staff member of the clinic the visit is at. The slot goes through
 * the same checks as a patient's own booking; the fee is collected at the
 * visit. The patient gets the usual confirmation.
 */
export async function bookForPatient(db: PrismaClient, actorUserId: string, input: BookForPatientInput) {
  const doctor = await db.doctorProfile.findUnique({
    where: { id: input.doctorProfileId },
    select: { id: true, slug: true, userId: true, verificationStatus: true },
  });
  if (!doctor || doctor.verificationStatus !== "APPROVED") {
    throw new AuthorizationError("DOCTOR_NOT_FOUND", "This doctor is not taking bookings.", 404);
  }

  let actingAs: "doctor" | "assistant" | "clinic" | null = await canActForDoctor(db, actorUserId, doctor.id, "booking");
  if (input.associationId) {
    const association = await db.clinicDoctorAssociation.findUnique({
      where: { id: input.associationId },
      select: { doctorProfileId: true, status: true, clinicId: true },
    });
    if (!association || association.doctorProfileId !== doctor.id || association.status !== "ACTIVE") {
      throw new AuthorizationError("ASSOCIATION_NOT_FOUND", "This doctor does not see patients at that clinic.", 404);
    }
    if (!actingAs) {
      const member = await db.clinicMembership.findUnique({
        where: { clinicId_userId: { clinicId: association.clinicId, userId: actorUserId } },
        select: { role: true, permissions: true },
      });
      if (member && (member.role === "OWNER" || member.permissions.includes("queue:manage"))) actingAs = "clinic";
    }
  } else if (input.practiceLocationId) {
    const location = await db.doctorPracticeLocation.findFirst({
      where: { id: input.practiceLocationId, doctorProfileId: doctor.id },
      select: { id: true },
    });
    if (!location) throw new AuthorizationError("LOCATION_NOT_FOUND", "Practice location not found.", 404);
  }
  if (!actingAs) {
    throw new AuthorizationError("FORBIDDEN", "You cannot book visits for this doctor.", 403);
  }

  // A retry with the same key returns the first booking instead of a second patient record.
  const replay = await db.appointment.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    select: { id: true, doctorProfileId: true, patientUserId: true },
  });
  if (replay) {
    if (replay.doctorProfileId !== doctor.id) {
      throw new AuthorizationError("IDEMPOTENCY_CONFLICT", "This request key was already used for another visit.", 409);
    }
    return db.appointment.findUniqueOrThrow({ where: { id: replay.id }, include: appointmentInclude });
  }

  const patientUserId = await resolveOrCreatePatient(
    db,
    {
      doctorProfileId: doctor.id,
      associationId: input.associationId,
      practiceLocationId: input.practiceLocationId,
      patientUserId: input.patientUserId,
      patientName: input.patientName,
      patientEmail: input.patientEmail,
      patientPhone: input.patientPhone,
      idempotencyKey: input.idempotencyKey,
    },
    actorUserId,
    doctor.id,
  );
  if (patientUserId === doctor.userId) {
    throw new AuthorizationError("SELF_BOOKING_FORBIDDEN", "A doctor cannot be booked as their own patient.", 400);
  }

  const hold = await createHold(db, patientUserId, {
    doctorSlug: doctor.slug,
    startsAt: input.startsAt,
    idempotencyKey: input.idempotencyKey,
    associationId: input.associationId,
    practiceLocationId: input.practiceLocationId,
    modality: "IN_PERSON",
    payMode: "in_hand",
  });
  // Booked by the practice: the fee is collected at the visit, never by an online link.
  if (hold.paymentStatus === "PENDING") {
    await db.appointment.update({ where: { id: hold.id }, data: { paymentStatus: "NOT_REQUIRED" } });
  }
  const confirmed = await confirmHold(db, patientUserId, hold.id);
  await db.auditLog.create({
    data: {
      actorId: actorUserId,
      action: "appointment.booked_for_patient",
      entityType: "appointment",
      entityId: confirmed.id,
      metadata: { as: actingAs, doctorProfileId: doctor.id, note: input.note ?? null },
    },
  });
  return confirmed;
}
