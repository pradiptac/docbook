import type { PrismaClient } from "@docbook/database";
import type { CreatePrescriptionInput } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";

const prescriptionInclude = {
  items: { orderBy: { sortOrder: "asc" as const } },
  doctor: { select: { id: true, displayName: true, slug: true } },
  appointment: {
    select: {
      id: true,
      startsAt: true,
      status: true,
      modality: true,
    },
  },
} as const;

export async function createPrescription(
  db: PrismaClient,
  doctorUserId: string,
  input: CreatePrescriptionInput,
) {
  const doctor = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
  });
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Doctor profile not found.",
      404,
    );
  }

  const appointment = await db.appointment.findUnique({
    where: { id: input.appointmentId },
    include: { prescription: true },
  });
  if (!appointment || appointment.doctorProfileId !== doctor.id) {
    throw new AuthorizationError(
      "APPOINTMENT_NOT_FOUND",
      "Appointment not found for this doctor.",
      404,
    );
  }
  if (
    appointment.status !== "COMPLETED" &&
    appointment.status !== "IN_CONSULTATION"
  ) {
    throw new AuthorizationError(
      "INVALID_STATE",
      "Prescriptions can only be written during or after a consult.",
      409,
    );
  }
  if (appointment.prescription) {
    throw new AuthorizationError(
      "PRESCRIPTION_EXISTS",
      "This appointment already has a prescription.",
      409,
    );
  }

  const row = await db.$transaction(async (tx) => {
    const created = await tx.prescription.create({
      data: {
        appointmentId: appointment.id,
        doctorProfileId: doctor.id,
        patientUserId: appointment.patientUserId,
        notes: input.notes,
        items: {
          create: input.items.map((item, index) => ({
            medicineName: item.medicineName,
            dosage: item.dosage,
            frequency: item.frequency,
            duration: item.duration,
            instructions: item.instructions,
            sortOrder: index,
          })),
        },
      },
      include: prescriptionInclude,
    });
    await tx.auditLog.create({
      data: {
        actorId: doctorUserId,
        action: "prescription.created",
        entityType: "prescription",
        entityId: created.id,
        metadata: { appointmentId: appointment.id, itemCount: input.items.length },
      },
    });
    return created;
  });

  const { emitPartnerEvent } = await import("../webhooks/service");
  await emitPartnerEvent(db, {
    event: "prescription.issued",
    doctorProfileId: row.doctorProfileId,
    clinicId: null,
    data: {
      prescriptionId: row.id,
      appointmentId: row.appointmentId,
      doctorProfileId: row.doctorProfileId,
      itemCount: input.items.length,
    },
  }).catch(() => undefined);

  return row;
}

export async function getPrescriptionForPatient(
  db: PrismaClient,
  patientUserId: string,
  prescriptionId: string,
) {
  const row = await db.prescription.findUnique({
    where: { id: prescriptionId },
    include: prescriptionInclude,
  });
  if (!row || row.patientUserId !== patientUserId) {
    throw new AuthorizationError(
      "PRESCRIPTION_NOT_FOUND",
      "Prescription not found.",
      404,
    );
  }
  return row;
}

export async function listPatientPrescriptions(
  db: PrismaClient,
  patientUserId: string,
) {
  return db.prescription.findMany({
    where: { patientUserId },
    include: prescriptionInclude,
    orderBy: { createdAt: "desc" },
  });
}

export async function listDoctorPrescriptions(
  db: PrismaClient,
  doctorUserId: string,
) {
  const doctor = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
  });
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Doctor profile not found.",
      404,
    );
  }
  return db.prescription.findMany({
    where: { doctorProfileId: doctor.id },
    include: prescriptionInclude,
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export function toPrescriptionDto(
  row: Awaited<ReturnType<typeof createPrescription>>,
) {
  return {
    id: row.id,
    appointmentId: row.appointmentId,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    doctor: row.doctor,
    appointment: {
      id: row.appointment.id,
      startsAt: row.appointment.startsAt.toISOString(),
      status: row.appointment.status,
      modality: row.appointment.modality,
    },
    items: row.items.map((i) => ({
      id: i.id,
      medicineName: i.medicineName,
      dosage: i.dosage,
      frequency: i.frequency,
      duration: i.duration,
      instructions: i.instructions,
      sortOrder: i.sortOrder,
    })),
  };
}
