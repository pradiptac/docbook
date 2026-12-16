import type { Prisma, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { requireOwnedClinic } from "./service";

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
  const allowed = ["ORDERED", "IN_PROGRESS", "COMPLETED", "CANCELLED"];
  if (!allowed.includes(status)) {
    throw new AuthorizationError(
      "INVALID_STATUS",
      `Status must be one of ${allowed.join(", ")}.`,
      400,
    );
  }
  const updated = await db.labOrder.update({
    where: { id: orderId },
    data: { status },
  });
  return { id: updated.id, status: updated.status };
}
