import type { Prisma, PrismaClient } from "@docbook/database";
import { appLink } from "../engagement/whatsapp";
import { AuthorizationError } from "../authz/permissions";
import { requireOwnedClinic } from "./service";
import { addHealthRecord } from "../engagement/health-record";
import { notifyUser } from "../engagement/inbox";

export async function createLabOrder(
  db: PrismaClient,
  actorUserId: string,
  input: {
    patientUserId: string;
    appointmentId?: string;
    tests: Array<{ code: string; name: string }>;
    notes?: string;
  },
) {
  const clinic = await requireOwnedClinic(db, actorUserId);
  if (!input.tests.length) {
    throw new AuthorizationError(
      "INVALID_INPUT",
      "At least one lab test is required.",
      400,
    );
  }
  if (clinic.verificationStatus !== "APPROVED") {
    throw new AuthorizationError(
      "CLINIC_NOT_APPROVED",
      "Lab orders open once the clinic is approved.",
      403,
    );
  }
  // Only the clinic's own patients: a visit at one of its branches, and the
  // named visit (if any) must be that patient's visit here.
  const visit = await db.appointment.findFirst({
    where: {
      patientUserId: input.patientUserId,
      clinicBranch: { clinicId: clinic.id },
      ...(input.appointmentId ? { id: input.appointmentId } : {}),
      status: { notIn: ["HELD", "CANCELLED", "EXPIRED"] },
    },
    select: { id: true },
  });
  if (!visit) {
    throw new AuthorizationError(
      "PATIENT_NOT_FOUND",
      "This patient has no visit at your clinic.",
      404,
    );
  }
  const order = await db.labOrder.create({
    data: {
      clinicId: clinic.id,
      patientUserId: input.patientUserId,
      appointmentId: input.appointmentId,
      testsJson: input.tests as Prisma.InputJsonValue,
      notes: input.notes,
      status: "ORDERED",
    },
  });
  return {
    id: order.id,
    status: order.status,
    patientUserId: order.patientUserId,
    appointmentId: order.appointmentId,
    tests: input.tests,
    notes: order.notes,
    createdAt: order.createdAt.toISOString(),
  };
}

export async function listLabOrders(db: PrismaClient, actorUserId: string) {
  const clinic = await requireOwnedClinic(db, actorUserId);
  const rows = await db.labOrder.findMany({
    where: { clinicId: clinic.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return rows.map((row) => ({
    id: row.id,
    status: row.status,
    patientUserId: row.patientUserId,
    appointmentId: row.appointmentId,
    tests: row.testsJson,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function updateLabOrderStatus(
  db: PrismaClient,
  actorUserId: string,
  orderId: string,
  status: string,
) {
  const clinic = await requireOwnedClinic(db, actorUserId);
  const existing = await db.labOrder.findFirst({
    where: { id: orderId, clinicId: clinic.id },
  });
  if (!existing) {
    throw new AuthorizationError("NOT_FOUND", "Lab order not found.", 404);
  }
  const allowed = ["ORDERED", "SAMPLE_COLLECTED", "IN_PROGRESS", "RESULT_READY", "COMPLETED", "CANCELLED"];
  if (!allowed.includes(status)) {
    throw new AuthorizationError(
      "INVALID_STATUS",
      `Status must be one of ${allowed.join(", ")}.`,
      400,
    );
  }
  const updated = await db.labOrder.update({
    where: { id: orderId },
    data: {
      status,
      ...(status === "SAMPLE_COLLECTED" && !existing.sampleAt ? { sampleAt: new Date() } : {}),
    },
  });
  return { id: updated.id, status: updated.status };
}

/** Patients seen at the clinic in the last 120 days, for the lab-order picker. */
export async function listClinicRecentPatients(db: PrismaClient, actorUserId: string) {
  const clinic = await requireOwnedClinic(db, actorUserId);
  const since = new Date(Date.now() - 120 * 86400_000);
  const rows = await db.appointment.findMany({
    where: {
      startsAt: { gte: since },
      status: { in: ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION", "COMPLETED"] },
      OR: [{ clinicBranch: { clinicId: clinic.id } }, { association: { clinicId: clinic.id } }],
    },
    orderBy: { startsAt: "desc" },
    take: 500,
    select: {
      id: true,
      startsAt: true,
      patient: { select: { id: true, name: true, phone: true } },
      familyMember: { select: { fullName: true } },
    },
  });
  const seen = new Set<string>();
  const out: { userId: string; appointmentId: string; name: string; phone: string | null; lastVisit: string }[] = [];
  for (const r of rows) {
    const label = r.familyMember?.fullName ?? r.patient.name;
    const key = `${r.patient.id}:${label}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      userId: r.patient.id,
      appointmentId: r.id,
      name: r.familyMember ? `${label} (via ${r.patient.name})` : label,
      phone: r.patient.phone,
      lastVisit: r.startsAt.toISOString(),
    });
  }
  return out.slice(0, 200);
}

/** Orders with patient names and result links for the lab board. */
export async function listLabBoard(db: PrismaClient, actorUserId: string, take = 200) {
  const clinic = await requireOwnedClinic(db, actorUserId);
  const rows = await db.labOrder.findMany({
    where: { clinicId: clinic.id },
    orderBy: { createdAt: "desc" },
    take,
  });
  const users = await db.user.findMany({
    where: { id: { in: [...new Set(rows.map((r) => r.patientUserId))] } },
    select: { id: true, name: true, phone: true },
  });
  return rows.map((r) => {
    const u = users.find((x) => x.id === r.patientUserId);
    return {
      id: r.id,
      status: r.status,
      patientName: u?.name ?? "Patient",
      patientPhone: u?.phone ?? null,
      tests: Array.isArray(r.testsJson) ? (r.testsJson as Array<{ code: string; name: string }>) : [],
      notes: r.notes,
      createdAt: r.createdAt.toISOString(),
      sampleAt: r.sampleAt?.toISOString() ?? null,
      resultAt: r.resultAt?.toISOString() ?? null,
      hasResult: Boolean(r.resultRecordId),
    };
  });
}

/**
 * Upload the result PDF/image: it lands in the patient's health record,
 * the order becomes RESULT_READY and the patient is told.
 */
export async function attachLabResult(
  db: PrismaClient,
  actorUserId: string,
  orderId: string,
  file: { body: Buffer; fileName: string },
) {
  const clinic = await requireOwnedClinic(db, actorUserId);
  const order = await db.labOrder.findFirst({ where: { id: orderId, clinicId: clinic.id } });
  if (!order) throw new AuthorizationError("NOT_FOUND", "Lab order not found.", 404);
  if (order.status === "CANCELLED") {
    throw new AuthorizationError("INVALID_STATE", "This order was cancelled.", 409);
  }
  const tests = Array.isArray(order.testsJson) ? (order.testsJson as Array<{ name?: string }>) : [];
  const title = `${tests.map((t) => t.name).filter(Boolean).join(", ") || "Lab result"} · ${clinic.name}`;
  let familyMemberId: string | null = null;
  if (order.appointmentId) {
    const appt = await db.appointment.findUnique({ where: { id: order.appointmentId }, select: { familyMemberId: true } });
    familyMemberId = appt?.familyMemberId ?? null;
  }
  const record = await addHealthRecord(db, order.patientUserId, {
    body: file.body,
    fileName: file.fileName,
    title: title.slice(0, 120),
    kind: "lab_report",
    familyMemberId,
    source: "clinic",
    sourceClinicId: clinic.id,
  });
  await db.labOrder.update({
    where: { id: order.id },
    data: { status: "RESULT_READY", resultAt: new Date(), resultRecordId: record.id, sampleAt: order.sampleAt ?? new Date() },
  });
  await notifyUser(
    db,
    {
      userId: order.patientUserId,
      kind: "health",
      title: "Your lab report is ready",
      body: `${title}. It's saved in your health record.`,
      href: "/patient/health",
    },
    { whatsapp: { template: "report_ready", params: [title, appLink("/patient/health")] } },
  );
  return { id: order.id, status: "RESULT_READY", recordId: record.id };
}
