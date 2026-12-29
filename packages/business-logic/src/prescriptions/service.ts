import type { PrismaClient } from "@docbook/database";
import type { CreatePrescriptionInput } from "@docbook/validation";
import { suggestRxQuantity } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { assertAllowedForModality, signPrescription } from "./esign";
import { checkConsultSafety } from "./safety";

const prescriptionInclude = {
  items: { orderBy: { sortOrder: "asc" as const } },
  doctor: { select: { id: true, displayName: true, slug: true } },
  versions: { where: { replacedAt: null }, select: { verifyCode: true }, take: 1 },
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

  assertAllowedForModality(appointment.modality, input.items);
  const safety = await checkConsultSafety(db, doctorUserId, appointment.id, input.items);
  const stops = safety.warnings.filter((w) => w.level === "stop");
  if (stops.length && !input.acknowledgeSafety) {
    throw new AuthorizationError(
      "RX_SAFETY_CHECK",
      `Check before signing: ${stops.map((w) => w.title).join("; ")}. Send acknowledgeSafety: true to sign anyway.`,
      409,
    );
  }

  const row = await db.$transaction(async (tx) => {
    const draft = await tx.prescription.create({
      data: {
        appointmentId: appointment.id,
        doctorProfileId: doctor.id,
        patientUserId: appointment.patientUserId,
        notes: input.notes,
        diagnosis: input.diagnosis || null,
        complaints: input.complaints || null,
        advice: input.advice || null,
        testsAdvised: input.testsAdvised || null,
        followUpDate: input.followUpDate
          ? new Date(`${input.followUpDate}T00:00:00Z`)
          : null,
        items: {
          create: input.items.map((item, index) => ({
            medicineName: item.medicineName,
            dosage: item.dosage,
            frequency: item.frequency,
            duration: item.duration,
            instructions: item.instructions,
            genericName: item.genericName || null,
            form: item.form || null,
            route: item.route || null,
            timing: item.timing || null,
            quantity: item.quantity || suggestRxQuantity(item),
            sortOrder: index,
          })),
        },
      },
    });
    await signPrescription(tx, draft.id, doctorUserId);
    const created = await tx.prescription.findUniqueOrThrow({
      where: { id: draft.id },
      include: prescriptionInclude,
    });
    await tx.auditLog.create({
      data: {
        actorId: doctorUserId,
        action: "prescription.created",
        entityType: "prescription",
        entityId: created.id,
        metadata: {
          appointmentId: appointment.id,
          itemCount: input.items.length,
        },
      },
    });
    return created;
  });

  const { syncPrescriptionReminders } = await import("../engagement/medicines");
  await syncPrescriptionReminders(db, row.id).catch(() => null);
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
  take = 50,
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
    take,
  });
}

export function toPrescriptionDto(
  row: Awaited<ReturnType<typeof createPrescription>>,
) {
  return {
    id: row.id,
    appointmentId: row.appointmentId,
    notes: row.notes,
    diagnosis: row.diagnosis,
    complaints: row.complaints,
    advice: row.advice,
    testsAdvised: row.testsAdvised,
    followUpDate: row.followUpDate?.toISOString().slice(0, 10) ?? null,
    rxNumber: row.rxNumber,
    version: row.currentVersion,
    signedAt: row.signedAt?.toISOString() ?? null,
    pdfUrl: `/api/v1/prescriptions/${row.id}/pdf`,
    /** Public page that shows the medicines; what the patient shares with a pharmacy. */
    verifyPath: row.versions?.[0]?.verifyCode ? `/rx/${row.versions[0].verifyCode}` : null,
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
      genericName: i.genericName,
      form: i.form,
      route: i.route,
      timing: i.timing,
      quantity: i.quantity,
      sortOrder: i.sortOrder,
    })),
  };
}
