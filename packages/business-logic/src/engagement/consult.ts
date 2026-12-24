import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { notifyUser } from "./inbox";
import { syncPrescriptionReminders } from "./medicines";
import { suggestRxQuantity } from "@docbook/validation";
import { rxExtras, type RxLine } from "./rx-templates";
import { checkConsultSafety } from "../prescriptions/safety";
import { assertAllowedForModality, signPrescription } from "../prescriptions/esign";

/** Everything the doctor needs on one screen for a visit (D2). */
export async function loadConsultWorkspace(db: PrismaClient, doctorUserId: string, appointmentId: string) {
  const doctor = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: { id: true, signatureObjectKey: true },
  });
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

  const last = history.find((h) => h.prescription && h.prescription.items.length);
  const lastPrescription = last?.prescription
    ? {
        appointmentId: last.id,
        date: last.startsAt.toISOString(),
        rxNumber: last.prescription.rxNumber,
        diagnosis: last.prescription.diagnosis ?? last.visitNote?.assessment ?? "",
        advice: last.prescription.advice ?? last.prescription.notes ?? "",
        testsAdvised: last.prescription.testsAdvised ?? "",
        items: last.prescription.items.map((i) => ({
          medicineName: i.medicineName,
          dosage: i.dosage,
          frequency: i.frequency,
          duration: i.duration,
          instructions: i.instructions ?? "",
          genericName: i.genericName ?? "",
          form: i.form ?? "",
          route: i.route ?? "",
          timing: i.timing ?? "",
          // Quantity is worked out again from the new dose and days.
          quantity: "",
        })),
      }
    : null;

  const dob = appt.familyMember?.dateOfBirth ?? null;
  const age = dob ? Math.floor((Date.now() - dob.getTime()) / (365.25 * 86400_000)) : null;

  return {
    id: appt.id,
    status: appt.status,
    modality: appt.modality,
    startsAt: appt.startsAt.toISOString(),
    tokenNumber: appt.tokenNumber,
    doctorHasSignature: Boolean(doctor.signatureObjectKey),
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
          byAssistant: appt.visitNote.authorUserId !== doctorUserId,
        }
      : null,
    lastPrescription,
    prescription: appt.prescription
      ? {
          id: appt.prescription.id,
          notes: appt.prescription.notes ?? "",
          diagnosis: appt.prescription.diagnosis ?? "",
          complaints: appt.prescription.complaints ?? "",
          advice: appt.prescription.advice ?? "",
          testsAdvised: appt.prescription.testsAdvised ?? "",
          followUpDate: appt.prescription.followUpDate?.toISOString().slice(0, 10) ?? null,
          rxNumber: appt.prescription.rxNumber,
          verifyCode:
            (
              await db.prescriptionVersion.findFirst({
                where: { prescriptionId: appt.prescription.id, replacedAt: null },
                select: { verifyCode: true },
              })
            )?.verifyCode ?? null,
          version: appt.prescription.currentVersion,
          signedAt: appt.prescription.signedAt?.toISOString() ?? null,
          items: appt.prescription.items.map((i) => ({
            medicineName: i.medicineName,
            dosage: i.dosage,
            frequency: i.frequency,
            duration: i.duration,
            instructions: i.instructions ?? "",
            genericName: i.genericName ?? "",
            form: i.form ?? "",
            route: i.route ?? "",
            timing: i.timing ?? "",
            quantity: i.quantity ?? "",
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
  input: {
    items: RxLine[];
    notes?: string | null;
    diagnosis?: string | null;
    complaints?: string | null;
    advice?: string | null;
    testsAdvised?: string | null;
    /** YYYY-MM-DD */
    followUpDate?: string | null;
    /** The doctor saw the safety warnings and signs anyway. */
    acknowledgeSafety?: boolean;
    /** template | repeat | blank: how writing started, for reports. */
    startedFrom?: string | null;
    templateId?: string | null;
  },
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
      ...rxExtras(i as unknown as Record<string, unknown>),
    }))
    .filter((i) => i.medicineName)
    .map((i) => ({ ...i, quantity: i.quantity ?? suggestRxQuantity(i) }));
  if (!items.length) throw new AuthorizationError("VALIDATION_ERROR", "Add at least one medicine.", 400);
  assertAllowedForModality(appt.modality, items);
  const safety = await checkConsultSafety(db, doctorUserId, appt.id, items);
  const stops = safety.warnings.filter((w) => w.level === "stop");
  if (stops.length && !input.acknowledgeSafety) {
    throw new AuthorizationError(
      "RX_SAFETY_CHECK",
      `Check before signing: ${stops.map((w) => w.title).join("; ")}.`,
      409,
    );
  }
  const notes = input.notes?.trim().slice(0, 1500) || null;
  const t = (v: string | null | undefined, n: number) => v?.trim().slice(0, n) || null;
  const followUpDate = /^\d{4}-\d{2}-\d{2}$/.test(input.followUpDate ?? "")
    ? new Date(`${input.followUpDate}T00:00:00Z`)
    : ((
        await db.followUp.findFirst({
          where: { appointmentId: appt.id, status: { not: "DISMISSED" } },
          select: { dueDate: true },
        })
      )?.dueDate ?? null);
  const extra = {
    diagnosis: t(input.diagnosis, 500),
    complaints: t(input.complaints, 800),
    advice: t(input.advice, 1500),
    testsAdvised: t(input.testsAdvised, 800),
    followUpDate,
  };
  const isNew = !appt.prescription;
  const startedFrom = ["template", "repeat", "blank"].includes(input.startedFrom ?? "") ? input.startedFrom! : null;
  const templateId =
    startedFrom === "template" && input.templateId
      ? ((
          await db.rxTemplate.findFirst({
            where: { id: input.templateId, doctorProfileId: doctor.id },
            select: { id: true },
          })
        )?.id ?? null)
      : null;
  // Keep the first answer: a later edit does not change how it was started.
  const origin =
    startedFrom && !appt.prescription?.startedFrom ? { startedFrom, templateId } : {};
  const previousItems = appt.prescription
    ? await db.prescriptionItem.findMany({
        where: { prescriptionId: appt.prescription.id },
        select: { id: true, medicineName: true },
      })
    : [];
  const rx = await db.$transaction(async (tx) => {
    if (appt.prescription) {
      await tx.prescriptionItem.deleteMany({ where: { prescriptionId: appt.prescription.id } });
      const updated = await tx.prescription.update({
        where: { id: appt.prescription.id },
        data: { notes, ...extra, ...origin, items: { create: items.map((it, i) => ({ ...it, sortOrder: i })) } },
        include: { items: true },
      });
      return { ...updated, signed: await signPrescription(tx, updated.id, doctorUserId) };
    }
    const created = await tx.prescription.create({
      data: {
        appointmentId: appt.id,
        doctorProfileId: doctor.id,
        patientUserId: appt.patientUserId,
        notes,
        ...extra,
        ...origin,
        items: { create: items.map((it, i) => ({ ...it, sortOrder: i })) },
      },
      include: { items: true },
    });
    return { ...created, signed: await signPrescription(tx, created.id, doctorUserId) };
  });
  await db.auditLog
    .create({
      data: {
        actorId: doctorUserId,
        action: isNew ? "prescription.created" : "prescription.updated",
        entityType: "prescription",
        entityId: rx.id,
        metadata: {
          appointmentId: appt.id,
          itemCount: items.length,
          source: "workspace",
          rxNumber: rx.signed.rxNumber,
          version: rx.signed.version,
          ...(stops.length ? { safetyOverrides: stops.map((w) => `${w.kind}: ${w.title}`) } : {}),
        },
      },
    })
    .catch(() => undefined);
  const reminders = await syncPrescriptionReminders(db, rx.id, previousItems).catch(() => null);
  const set = reminders ? reminders.created + reminders.updated : 0;
  await notifyUser(db, {
    userId: appt.patientUserId,
    kind: "health",
    title: isNew
      ? `Prescription from ${doctor.displayName?.trim() || doctor.user.name}`
      : `Prescription updated by ${doctor.displayName?.trim() || doctor.user.name}`,
    body: `${items.length} medicine${items.length === 1 ? "" : "s"}. ${
      set ? `Reminders are on for ${set}; change times in Medicines.` : "Open it to see how to take each one."
    }`,
    href: `/patient/visit/${appt.id}`,
  });
  return {
    id: rx.id,
    itemCount: items.length,
    rxNumber: rx.signed.rxNumber,
    version: rx.signed.version,
    verifyCode: rx.signed.verifyCode,
  };
}
