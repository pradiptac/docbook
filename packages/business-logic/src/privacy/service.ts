import { codeKeysOf } from "../users/account-identity";
import { getObjectStore } from "../storage/object-store";
import type { PrismaClient } from "@docbook/database";
import { Prisma } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { phoneLookupVariants } from "../notifications/whatsapp-assistant";
import { assertCanErase } from "./blockers";
import { buildDataCopy } from "./data-copy";
import {
  noticeDataCopyReady,
  noticePrivacyRequest,
  noticeRequestDeclined,
} from "./notices";
import { deleteTourismFiles } from "../tourism/partners";
import { eraseTourismData, exportTourismData } from "../tourism/privacy";

/** How long a prepared copy can be downloaded. The sweep clears it after that. */
export const DATA_COPY_DAYS = 7;
/** Open requests older than this stand out for the Super Admin. */
export const PRIVACY_REQUEST_DUE_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;
const OPEN = ["PENDING", "PROCESSING"];

const copyEndsAt = (completedAt: Date) =>
  new Date(completedAt.getTime() + DATA_COPY_DAYS * DAY_MS);

export async function requestDataExport(db: PrismaClient, userId: string) {
  const open = await db.privacyRequest.findFirst({
    where: { userId, type: "EXPORT", status: { in: OPEN } },
  });
  const row =
    open ??
    (await db.privacyRequest.create({
      data: { userId, type: "EXPORT", status: "PENDING" },
    }));
  if (!open) await noticePrivacyRequest(db, userId);
  return {
    id: row.id,
    type: row.type,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function requestDataErasure(db: PrismaClient, userId: string) {
  const pending = await db.privacyRequest.findFirst({
    where: {
      userId,
      type: "ERASURE",
      status: { in: ["PENDING", "PROCESSING"] },
    },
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
  await noticePrivacyRequest(db, userId);
  return {
    id: row.id,
    type: row.type,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listPrivacyRequests(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  const [rows, declined, ready] = await Promise.all([
    db.privacyRequest.findMany({
      where: { userId },
      select: {
        id: true,
        type: true,
        status: true,
        completedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    // Apart from the list, which must not load whole data copies.
    db.privacyRequest.findMany({
      where: { userId, status: "REJECTED" },
      select: { id: true, payload: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    db.privacyRequest.findMany({
      where: { userId, ...downloadable(now) },
      select: { id: true },
    }),
  ]);
  const readyIds = new Set(ready.map((r) => r.id));
  const reasons = new Map(
    declined.map((r) => [r.id, declineReason(r.payload)]),
  );
  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    status: r.status,
    completedAt: r.completedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
    /** Until when a copy can be downloaded; null when there is nothing to download. */
    availableUntil:
      r.completedAt && readyIds.has(r.id)
        ? copyEndsAt(r.completedAt).toISOString()
        : null,
    /** Why it was declined, in the words of the Super Admin. */
    declineReason: reasons.get(r.id) ?? null,
  }));
}

/** The reason kept on a declined request; null for anything else in the payload. */
export function declineReason(payload: Prisma.JsonValue): string | null {
  const reason =
    payload && typeof payload === "object" && !Array.isArray(payload)
      ? payload.declineReason
      : null;
  return typeof reason === "string" ? reason : null;
}

/** Closes an open request without doing it. The person sees the reason and may ask again. */
export async function declinePrivacyRequest(
  db: PrismaClient,
  requestId: string,
  actorId: string,
  reason: string,
) {
  const request = await db.privacyRequest.findUnique({
    where: { id: requestId },
    select: { userId: true, type: true },
  });
  if (!request) {
    throw new AuthorizationError("NOT_FOUND", "Request not found.", 404);
  }
  await db.$transaction(async (tx) => {
    const { count } = await tx.privacyRequest.updateMany({
      where: { id: requestId, status: { in: OPEN } },
      data: {
        status: "REJECTED",
        completedAt: new Date(),
        payload: { declineReason: reason },
      },
    });
    if (!count) {
      throw new AuthorizationError(
        "INVALID_STATE",
        "This request is already closed.",
        409,
      );
    }
    // The reason stays on the request only, so an erasure can remove it.
    await tx.auditLog.create({
      data: {
        actorId,
        action: "privacy.request_declined",
        entityType: "privacy_request",
        entityId: requestId,
        metadata: { userId: request.userId, type: request.type },
      },
    });
  });
  await noticeRequestDeclined(db, request.userId);
  return { id: requestId, status: "REJECTED" as const };
}

const downloadable = (now: Date) =>
  ({
    type: "EXPORT",
    status: "COMPLETED",
    completedAt: { gt: new Date(now.getTime() - DATA_COPY_DAYS * DAY_MS) },
    payload: { not: Prisma.DbNull },
  }) satisfies Prisma.PrivacyRequestWhereInput;

/** The prepared copy, for the person it is about. */
export async function readDataCopy(
  db: PrismaClient,
  userId: string,
  requestId: string,
  now = new Date(),
): Promise<Prisma.JsonValue> {
  const row = await db.privacyRequest.findFirst({
    where: { id: requestId, userId, ...downloadable(now) },
    select: { payload: true },
  });
  if (!row) {
    throw new AuthorizationError(
      "NOT_FOUND",
      "This copy is no longer here. Please ask for a new one.",
      404,
    );
  }
  await db.auditLog.create({
    data: {
      actorId: userId,
      action: "privacy.export_downloaded",
      entityType: "privacy_request",
      entityId: requestId,
    },
  });
  return row.payload;
}

/** Sweep step: clears prepared copies whose week is over. */
export async function clearExpiredDataCopies(
  db: PrismaClient,
  now = new Date(),
): Promise<number> {
  const { count } = await db.privacyRequest.updateMany({
    where: {
      type: "EXPORT",
      status: "COMPLETED", // a declined one keeps its reason
      completedAt: { lte: new Date(now.getTime() - DATA_COPY_DAYS * DAY_MS) },
      payload: { not: Prisma.DbNull },
    },
    data: { payload: Prisma.DbNull },
  });
  return count;
}

/**
 * Erases the person of an ERASURE request, all in one transaction: their name,
 * contact details, sign-in and everything that only served the account. Medical
 * records, payments and invoices stay under "Erased User". The lists shown to
 * people are privacyPage.removed* and kept* in the translations, and
 * docs/SECURITY_AND_PRIVACY.md: change them together.
 *
 * `guard` refuses accounts that still have duties or open work. The Super Admin
 * action always sets it.
 */
export async function processErasureRequest(
  db: PrismaClient,
  requestId: string,
  actorId?: string,
  options: { guard?: boolean } = {},
) {
  const now = new Date();
  let photoKey: string | null = null;
  const files = await db.$transaction(
    async (tx) => {
      const [request] = await tx.$queryRaw<
        { userId: string; type: string; status: string }[]
      >`
        SELECT "userId", "type", "status" FROM "privacy_request"
        WHERE "id" = ${requestId} FOR UPDATE`;
      if (request?.type !== "ERASURE") {
        throw new AuthorizationError(
          "NOT_FOUND",
          "Erasure request not found.",
          404,
        );
      }
      if (request.status === "COMPLETED") return null;
      if (!OPEN.includes(request.status)) {
        throw new AuthorizationError(
          "INVALID_STATE",
          "This request is already closed.",
          409,
        );
      }
      const { userId } = request;
      const actor = actorId ?? userId;

      // Nothing that points at the person can be added until this is done.
      await tx.$queryRaw`SELECT 1 FROM "user" WHERE "id" = ${userId} FOR UPDATE`;
      if (options.guard) await assertCanErase(tx, userId, actor, now);
      photoKey = (await tx.user.findUnique({ where: { id: userId }, select: { imageObjectKey: true } }))?.imageObjectKey ?? null;
      await eraseAccount(tx, userId, now);
      const erased = await eraseTourismData(tx, userId, actor, now);

      await tx.privacyRequest.updateMany({
        where: { userId, type: "EXPORT", status: { in: OPEN } },
        data: { status: "REJECTED", completedAt: now },
      });
      await tx.privacyRequest.updateMany({
        where: { userId },
        data: { payload: Prisma.DbNull },
      });
      await tx.privacyRequest.update({
        where: { id: requestId },
        data: {
          status: "COMPLETED",
          completedAt: now,
          payload: { anonymisedAt: now.toISOString() },
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: actor,
          action: "privacy.erasure_completed",
          entityType: "privacy_request",
          entityId: requestId,
          metadata: { userId },
        },
      });
      return { userId, rows: erased };
    },
    { timeout: 30_000 },
  );
  if (photoKey) await getObjectStore().delete(photoKey).catch(() => undefined);
  if (files) await deleteTourismFiles(db, actorId ?? files.userId, files.rows);
  return { id: requestId, status: "COMPLETED" as const };
}

/** Everything outside medical tourism, which has its own rules. */
async function eraseAccount(
  tx: Prisma.TransactionClient,
  userId: string,
  now: Date,
) {
  const user = await tx.user.findUniqueOrThrow({
    where: { id: userId },
    select: { email: true, phone: true, patientProfile: true },
  });
  const phones = user.phone
    ? [...new Set([user.phone, ...phoneLookupVariants(user.phone)])]
    : [];
  const contacts = [user.email, ...phones];
  const ofUser = { where: { userId } };
  const ofPatient = { patientUserId: userId };

  // The way in.
  await tx.session.deleteMany(ofUser);
  await tx.account.deleteMany(ofUser);
  await tx.userDevice.deleteMany(ofUser);
  await tx.verification.deleteMany({ where: { identifier: { in: [...contacts, ...codeKeysOf(userId, user.email)] } } });
  await tx.phoneOtpChallenge.deleteMany({ where: { phone: { in: phones } } });
  await tx.userRole.deleteMany({
    where: { userId, role: "TOURISM_COORDINATOR" },
  });

  // What was sent to them, and where.
  await tx.inAppNotification.deleteMany(ofUser);
  await tx.outboundMessage.deleteMany({
    where: { OR: [{ userId }, { to: { in: contacts } }] },
  });
  await tx.whatsAppInboundEvent.deleteMany({
    where: { fromPhone: { in: phones } },
  });
  await tx.newsletterSubscriber.deleteMany({
    where: { email: { equals: user.email, mode: "insensitive" } },
  });
  await tx.notificationPreference.deleteMany(ofUser);

  // Ways for others to see or act for them.
  await tx.healthShareLink.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: now },
  });
  await tx.healthShareLink.updateMany({ ...ofUser, data: { label: null } });
  await tx.emergencyCard.deleteMany({ where: { ownerUserId: userId } });
  await tx.activityDay.deleteMany(ofUser);
  await tx.activitySession.deleteMany(ofUser);
  await tx.heartRateHour.deleteMany(ofUser);
  await tx.phoneHealthLink.deleteMany(ofUser);
  await tx.activityDoctor.deleteMany(ofUser);
  await tx.caregiverLink.updateMany({
    where: { endedAt: null, OR: [{ caregiverUserId: userId }, ofPatient] },
    data: { status: "ENDED", endedAt: now, doseAlerts: false },
  });

  // Nothing left to remind them of.
  await tx.savedDoctor.deleteMany(ofUser);
  await tx.appointmentWaitlist.deleteMany({ where: ofPatient });
  await tx.wellnessReminder.deleteMany(ofUser);
  await tx.medicineReminder.updateMany({ ...ofUser, data: { active: false } });

  // Names, numbers and addresses on rows that stay.
  if (user.patientProfile) {
    await tx.patientProfile.update({
      where: { userId },
      data: { abhaNumber: null, abhaAddress: null, abhaVerified: false },
    });
    await tx.patientFamilyMember.updateMany({
      where: { patientProfileId: user.patientProfile.id },
      data: { fullName: "Erased", dateOfBirth: null },
    });
  }
  await tx.patientHealthProfile.updateMany({
    where: { ownerUserId: userId },
    data: { dateOfBirth: null },
  });
  await tx.patientInsurance.updateMany({
    ...ofUser,
    data: { policyNumberEnc: null, policyLast4: null, holderName: null },
  });
  await tx.appointment.updateMany({
    where: ofPatient,
    data: { visitAddress: null, visitPincode: null },
  });
  await tx.labBooking.updateMany({
    where: ofPatient,
    data: { addressLine: null, pincode: null, contactPhone: null },
  });
  await tx.healthEventSignup.updateMany({
    ...ofUser,
    data: { attendeeName: "Erased", phone: null },
  });
  await tx.healthQuestion.updateMany({
    where: { askerUserId: userId },
    data: { askerFirstName: null, anonymous: true },
  });
  await tx.thankYouNote.updateMany({
    where: ofPatient,
    data: { showName: false },
  });
  await tx.referral.updateMany({
    where: { inviteeUserId: userId },
    data: { inviteePhone: null },
  });

  // The whole id: a short one could be taken by somebody else already.
  const email = `erased_${userId}@erased.invalid`.toLowerCase();
  await tx.supportTicket.updateMany({
    where: { OR: [{ userId }, { email: user.email }] },
    data: { email },
  });
  await tx.user.update({
    where: { id: userId },
    data: {
      name: "Erased User",
      email,
      emailVerified: false,
      phone: null,
      phoneVerifiedAt: null,
      image: null,
      imageObjectKey: null,
    },
  });
}

/** Prepares the copy of an EXPORT request and tells the person it is there. */
export async function processExportRequest(
  db: PrismaClient,
  requestId: string,
  actorId?: string,
) {
  const request = await db.privacyRequest.findUnique({
    where: { id: requestId },
  });
  if (request?.type !== "EXPORT") {
    throw new AuthorizationError("NOT_FOUND", "Export request not found.", 404);
  }
  const already = () =>
    new AuthorizationError(
      "INVALID_STATE",
      "This request is already closed.",
      409,
    );
  if (!OPEN.includes(request.status)) throw already();
  const { userId } = request;
  const payload = await buildDataCopy(db, userId);
  // An erasure in the meantime closes the request: nothing is stored then.
  const { count } = await db.privacyRequest.updateMany({
    where: { id: requestId, status: { in: OPEN } },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
      payload: payload as Prisma.InputJsonValue,
    },
  });
  if (!count) throw already();
  await db.auditLog.create({
    data: {
      actorId: actorId ?? userId,
      action: "privacy.export_prepared",
      entityType: "privacy_request",
      entityId: requestId,
      metadata: { userId },
    },
  });
  await noticeDataCopyReady(db, userId);
  return { id: requestId, status: "COMPLETED" as const, payload };
}
