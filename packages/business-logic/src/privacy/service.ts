import type { Prisma, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { deleteTourismFiles } from "../tourism/partners";
import { eraseTourismData, exportTourismData } from "../tourism/privacy";

export async function requestDataExport(db: PrismaClient, userId: string) {
  const row = await db.privacyRequest.create({
    data: {
      userId,
      type: "EXPORT",
      status: "PENDING",
    },
  });
  return {
    id: row.id,
    type: row.type,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function requestDataErasure(db: PrismaClient, userId: string) {
  const pending = await db.privacyRequest.findFirst({
    where: { userId, type: "ERASURE", status: { in: ["PENDING", "PROCESSING"] } },
  });
  if (pending) {
    return {
      id: pending.id,
      type: pending.type,
      status: pending.status,
      createdAt: pending.createdAt.toISOString(),
    };
  }
  const row = await db.privacyRequest.create({
    data: {
      userId,
      type: "ERASURE",
      status: "PENDING",
    },
  });
  await db.auditLog.create({
    data: {
      actorId: userId,
      action: "privacy.erasure_requested",
      entityType: "privacy_request",
      entityId: row.id,
    },
  });
  return {
    id: row.id,
    type: row.type,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listPrivacyRequests(db: PrismaClient, userId: string) {
  const rows = await db.privacyRequest.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    status: r.status,
    completedAt: r.completedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
  }));
}

/**
 * Soft-anonymise PII for DPDP erasure. Keeps appointment integrity
 * but strips identifiable patient fields.
 */
export async function processErasureRequest(
  db: PrismaClient,
  requestId: string,
  actorId?: string,
) {
  const request = await db.privacyRequest.findUnique({ where: { id: requestId } });
  if (!request || request.type !== "ERASURE") {
    throw new AuthorizationError("NOT_FOUND", "Erasure request not found.", 404);
  }
  if (request.status === "COMPLETED") {
    return { id: request.id, status: request.status };
  }

  await db.privacyRequest.update({
    where: { id: requestId },
    data: { status: "PROCESSING" },
  });

  const userId = request.userId;
  const tombstone = `erased_${userId.slice(0, 8)}`;

  const files = await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: {
        name: "Erased User",
        email: `${tombstone}@erased.invalid`,
        phone: null,
        image: null,
      },
    });
    const profile = await tx.patientProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (profile) {
      await tx.patientFamilyMember.updateMany({
        where: { patientProfileId: profile.id },
        data: {
          fullName: "Erased",
          dateOfBirth: null,
        },
      });
    }
    const erased = await eraseTourismData(tx, userId, actorId ?? userId);
    await tx.privacyRequest.update({
      where: { id: requestId },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
        payload: { anonymisedAt: new Date().toISOString() } as Prisma.InputJsonValue,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: actorId ?? userId,
        action: "privacy.erasure_completed",
        entityType: "privacy_request",
        entityId: requestId,
        metadata: { userId },
      },
    });
    return erased;
  });
  await deleteTourismFiles(db, actorId ?? userId, files);

  return { id: requestId, status: "COMPLETED" as const };
}

export async function processExportRequest(
  db: PrismaClient,
  requestId: string,
) {
  const request = await db.privacyRequest.findUnique({ where: { id: requestId } });
  if (!request || request.type !== "EXPORT") {
    throw new AuthorizationError("NOT_FOUND", "Export request not found.", 404);
  }
  const user = await db.user.findUnique({
    where: { id: request.userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      createdAt: true,
    },
  });
  const appointments = await db.appointment.findMany({
    where: { patientUserId: request.userId },
    select: {
      id: true,
      startsAt: true,
      status: true,
      modality: true,
      doctorProfileId: true,
    },
    take: 500,
  });
  const tourism = await exportTourismData(db, request.userId);
  const payload = {
    user,
    appointments: appointments.map((a) => ({
      ...a,
      startsAt: a.startsAt.toISOString(),
    })),
    ...(tourism ? { tourism } : {}),
    exportedAt: new Date().toISOString(),
  };
  await db.privacyRequest.update({
    where: { id: requestId },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
      payload: payload as Prisma.InputJsonValue,
    },
  });
  return { id: requestId, status: "COMPLETED" as const, payload };
}
