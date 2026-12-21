import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { notifyUser } from "./inbox";
import type { RxLine } from "./rx-templates";

/** Everything the doctor needs on one screen for a visit (D2). */
export async function loadConsultWorkspace(db: PrismaClient, doctorUserId: string, appointmentId: string) {
  const doctor = await db.doctorProfile.findUnique({ where: { userId: doctorUserId }, select: { id: true } });
  if (!doctor) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
  const appt = await db.appointment.findFirst({
    where: { id: appointmentId, doctorProfileId: doctor.id },
    include: {
      patient: { select: { id: true, name: true, phone: true, email: true } },
      familyMember: { select: { fullName: true, relationship: true, dateOfBirth: true } },
      intake: true,
      visitNote: true,
      prescription: { include: { items: { orderBy: { sortOrder: "asc" } } } },
      clinicBranch: { select: { name: true } },
      practiceLocation: { select: { name: true } },
    },
  });
  if (!appt) throw new AuthorizationError("NOT_FOUND", "Appointment not found.", 404);
  // A visit that never went ahead does not open the patient's history or files.
  const opensFile = !["HELD", "CANCELLED", "EXPIRED"].includes(appt.status);

  const [history, followUp, records, vitals] = await Promise.all([
    db.appointment.findMany({
      where: {
        doctorProfileId: doctor.id,
        patientUserId: appt.patientUserId,
        familyMemberId: appt.familyMemberId,
        id: { not: appt.id },
        status: "COMPLETED",
      },
      orderBy: { startsAt: "desc" },
      take: 10,
      include: {
        visitNote: { select: { chiefComplaint: true, assessment: true, plan: true } },
        prescription: { include: { items: { orderBy: { sortOrder: "asc" } } } },
      },
    }),
    db.followUp.findFirst({ where: { appointmentId: appt.id, status: { not: "DISMISSED" } } }),
    db.healthRecord.findMany({
      where: { ownerUserId: opensFile ? appt.patientUserId : "__none__", familyMemberId: appt.familyMemberId, sharedWithDoctors: true },
      orderBy: { recordDate: "desc" },
      take: 12,
    }),
    db.vitalReading.findMany({
      where: { ownerUserId: opensFile ? appt.patientUserId : "__none__", familyMemberId: appt.familyMemberId },
      orderBy: { takenAt: "desc" },
      take: 60,
    }),
  ]);

  const latestVitals = new Map<string, (typeof vitals)[number]>();
  for (const v of vitals) if (!latestVitals.has(v.type)) latestVitals.set(v.type, v);

  const dob = appt.familyMember?.dateOfBirth ?? null;
  const age = dob ? Math.floor((Date.now() - dob.getTime()) / (365.25 * 86400_000)) : null;

  return {
    id: appt.id,
    status: appt.status,
    modality: appt.modality,
    startsAt: appt.startsAt.toISOString(),
    tokenNumber: appt.tokenNumber,
    place:
      appt.modality === "HOME_VISIT" && appt.visitAddress
        ? `${appt.visitAddress}${appt.visitPincode ? ` ${appt.visitPincode}` : ""}`
        : (appt.clinicBranch?.name ?? appt.practiceLocation?.name ?? null),
    patient: {
      name: appt.familyMember?.fullName ?? appt.patient.name,
      bookedBy: appt.familyMember ? appt.patient.name : null,
      relationship: appt.familyMember?.relationship ?? null,
      age,
      phone: appt.patient.phone,
    },
    intake: appt.intake,
    note: appt.visitNote
      ? {
          chiefComplaint: appt.visitNote.chiefComplaint ?? "",
          examination: appt.visitNote.examination ?? "",
          assessment: appt.visitNote.assessment ?? "",
          plan: appt.visitNote.plan ?? "",
          vitals: (appt.visitNote.vitalsJson as Record<string, string> | null) ?? {},
        }
      : null,
    prescription: appt.prescription
      ? {
          id: appt.prescription.id,
          notes: appt.prescription.notes ?? "",
          items: appt.prescription.items.map((i) => ({
            medicineName: i.medicineName,
            dosage: i.dosage,
            frequency: i.frequency,
            duration: i.duration,
            instructions: i.instructions ?? "",
          })),
        }
      : null,
    followUp: followUp ? { dueDate: followUp.dueDate.toISOString().slice(0, 10), note: followUp.note } : null,
    history: history.map((h) => ({
      id: h.id,
      startsAt: h.startsAt.toISOString(),
      chiefComplaint: h.visitNote?.chiefComplaint ?? null,
      assessment: h.visitNote?.assessment ?? null,
      plan: h.visitNote?.plan ?? null,
      medicines: h.prescription?.items.map((i) => `${i.medicineName} ${i.dosage} · ${i.frequency} · ${i.duration}`) ?? [],
      items:
        h.prescription?.items.map((i) => ({
          medicineName: i.medicineName,
          dosage: i.dosage,
          frequency: i.frequency,
          duration: i.duration,
          instructions: i.instructions ?? "",
        })) ?? [],
    })),
    records: records.map((r) => ({
      id: r.id,
      title: r.title,
      kind: r.kind,
      recordDate: r.recordDate.toISOString().slice(0, 10),
      url: `/api/v1/me/health-records/${r.id}`,
    })),
    vitals: [...latestVitals.values()].map((v) => ({
      type: v.type,
      value: v.value,
      value2: v.value2,
      context: v.context,
      takenAt: v.takenAt.toISOString(),
    })),
  };
}

/**
 * Create or replace the visit's prescription from the workspace. Allowed once
 * the consult has started. The patient gets an inbox item and a push.
 */
export async function savePrescriptionFromWorkspace(
  db: PrismaClient,
  doctorUserId: string,
  appointmentId: string,
  input: { items: RxLine[]; notes?: string | null },
) {
  const doctor = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: { id: true, displayName: true, user: { select: { name: true } } },
  });
  if (!doctor) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
  const appt = await db.appointment.findFirst({
    where: { id: appointmentId, doctorProfileId: doctor.id },
    include: { prescription: true },
  });
  if (!appt) throw new AuthorizationError("NOT_FOUND", "Appointment not found.", 404);
  if (!["IN_CONSULTATION", "COMPLETED"].includes(appt.status)) {
    throw new AuthorizationError("INVALID_STATE", "Start the consult before writing a prescription.", 409);
  }
  const items = (input.items ?? [])
    .map((i) => ({
      medicineName: String(i.medicineName ?? "").trim().slice(0, 120),
      dosage: String(i.dosage ?? "").trim().slice(0, 60),
      frequency: String(i.frequency ?? "").trim().slice(0, 60),
      duration: String(i.duration ?? "").trim().slice(0, 60),
      instructions: String(i.instructions ?? "").trim().slice(0, 200) || null,
    }))
    .filter((i) => i.medicineName);
  if (!items.length) throw new AuthorizationError("VALIDATION_ERROR", "Add at least one medicine.", 400);
  const notes = input.notes?.trim().slice(0, 1500) || null;
  const isNew = !appt.prescription;
  const rx = await db.$transaction(async (tx) => {
    if (appt.prescription) {
      await tx.prescriptionItem.deleteMany({ where: { prescriptionId: appt.prescription.id } });
      return tx.prescription.update({
        where: { id: appt.prescription.id },
        data: { notes, items: { create: items.map((it, i) => ({ ...it, sortOrder: i })) } },
        include: { items: true },
      });
    }
    return tx.prescription.create({
      data: {
        appointmentId: appt.id,
        doctorProfileId: doctor.id,
        patientUserId: appt.patientUserId,
        notes,
        items: { create: items.map((it, i) => ({ ...it, sortOrder: i })) },
      },
      include: { items: true },
    });
  });
  await db.auditLog
    .create({
      data: {
        actorId: doctorUserId,
        action: isNew ? "prescription.created" : "prescription.updated",
        entityType: "prescription",
        entityId: rx.id,
        metadata: { appointmentId: appt.id, itemCount: items.length, source: "workspace" },
      },
    })
    .catch(() => undefined);
  await notifyUser(db, {
    userId: appt.patientUserId,
    kind: "health",
    title: isNew
      ? `Prescription from ${doctor.displayName?.trim() || doctor.user.name}`
      : `Prescription updated by ${doctor.displayName?.trim() || doctor.user.name}`,
    body: `${items.length} medicine${items.length === 1 ? "" : "s"}. Turn on reminders so you never miss a dose.`,
    href: `/patient/visit/${appt.id}`,
  });
  return { id: rx.id, itemCount: items.length };
}
