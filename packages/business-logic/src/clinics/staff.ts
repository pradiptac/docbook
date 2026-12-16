import { createHash, randomBytes } from "node:crypto";
import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { assertWithinLimit } from "../subscriptions/service";
import { requireOwnedClinic } from "./service";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function mintToken() {
  const token = randomBytes(24).toString("hex");
  return { token, hash: hashToken(token) };
}

export async function inviteClinicStaff(
  db: PrismaClient,
  ownerUserId: string,
  input: { email: string; role?: "STAFF" | "OWNER"; expiresInDays?: number },
) {
  const clinic = await requireOwnedClinic(db, ownerUserId);
  const staffCount = await db.clinicMembership.count({
    where: { clinicId: clinic.id },
  });
  await assertWithinLimit(
    db,
    { kind: "clinic", clinicId: clinic.id },
    "max_staff",
    staffCount + 1,
  );

  const email = input.email.trim().toLowerCase();
  const role = input.role === "OWNER" ? "OWNER" : "STAFF";
  const existing = await db.clinicInvitation.findFirst({
    where: { clinicId: clinic.id, email, status: "PENDING" },
  });
  if (existing) {
    throw new AuthorizationError(
      "INVITE_PENDING",
      "An invitation is already pending for this email.",
      409,
    );
  }

  const { token, hash } = mintToken();
  const expiresAt = new Date(
    Date.now() + (input.expiresInDays ?? 7) * 24 * 60 * 60 * 1000,
  );

  const invite = await db.$transaction(async (tx) => {
    const row = await tx.clinicInvitation.create({
      data: {
        clinicId: clinic.id,
        email,
        role,
        inviteTokenHash: hash,
        invitedByUserId: ownerUserId,
        expiresAt,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: ownerUserId,
        action: "clinic.staff_invited",
        entityType: "clinic_invitation",
        entityId: row.id,
        metadata: { email, role, clinicId: clinic.id },
      },
    });
    return row;
  });

  return {
    invitation: {
      id: invite.id,
      email: invite.email,
      role: invite.role,
      status: invite.status,
      expiresAt: invite.expiresAt.toISOString(),
      createdAt: invite.createdAt.toISOString(),
    },
    /** Plain token — return once for email/link. */
    token,
  };
}

export async function listClinicInvitations(db: PrismaClient, ownerUserId: string) {
  const clinic = await requireOwnedClinic(db, ownerUserId);
  const rows = await db.clinicInvitation.findMany({
    where: { clinicId: clinic.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return rows.map((r) => ({
    id: r.id,
    email: r.email,
    role: r.role,
    status: r.status,
    expiresAt: r.expiresAt.toISOString(),
    acceptedAt: r.acceptedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function revokeClinicInvitation(
  db: PrismaClient,
  ownerUserId: string,
  invitationId: string,
) {
  const clinic = await requireOwnedClinic(db, ownerUserId);
  const row = await db.clinicInvitation.findUnique({ where: { id: invitationId } });
  if (!row || row.clinicId !== clinic.id) {
    throw new AuthorizationError("INVITE_NOT_FOUND", "Invitation not found.", 404);
  }
  if (row.status !== "PENDING") return row;
  return db.clinicInvitation.update({
    where: { id: invitationId },
    data: { status: "REVOKED" },
  });
}

export async function acceptClinicInvitation(
  db: PrismaClient,
  userId: string,
  userEmail: string,
  token: string,
) {
  const hash = hashToken(token);
  const invite = await db.clinicInvitation.findUnique({
    where: { inviteTokenHash: hash },
  });
  if (!invite || invite.status !== "PENDING") {
    throw new AuthorizationError("INVITE_INVALID", "Invitation is invalid.", 404);
  }
  if (invite.expiresAt.getTime() < Date.now()) {
    await db.clinicInvitation.update({
      where: { id: invite.id },
      data: { status: "EXPIRED" },
    });
    throw new AuthorizationError("INVITE_EXPIRED", "Invitation has expired.", 410);
  }
  if (invite.email.toLowerCase() !== userEmail.trim().toLowerCase()) {
    throw new AuthorizationError(
      "INVITE_EMAIL_MISMATCH",
      "Sign in with the invited email to accept.",
      403,
    );
  }

  const staffCount = await db.clinicMembership.count({
    where: { clinicId: invite.clinicId },
  });
  await assertWithinLimit(
    db,
    { kind: "clinic", clinicId: invite.clinicId },
    "max_staff",
    staffCount + 1,
  );

  const result = await db.$transaction(async (tx) => {
    await tx.clinicMembership.upsert({
      where: {
        clinicId_userId: { clinicId: invite.clinicId, userId },
      },
      create: {
        clinicId: invite.clinicId,
        userId,
        role: invite.role,
      },
      update: { role: invite.role },
    });

    const appRole = invite.role === "OWNER" ? "CLINIC_OWNER" : "CLINIC_STAFF";
    await tx.userRole.upsert({
      where: { userId_role: { userId, role: appRole } },
      create: { userId, role: appRole },
      update: {},
    });

    const updated = await tx.clinicInvitation.update({
      where: { id: invite.id },
      data: {
        status: "ACCEPTED",
        acceptedAt: new Date(),
        acceptedUserId: userId,
        inviteTokenHash: `used_${invite.id}`,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: userId,
        action: "clinic.staff_accepted",
        entityType: "clinic_invitation",
        entityId: invite.id,
        metadata: { clinicId: invite.clinicId, role: invite.role },
      },
    });

    return updated;
  });

  return {
    clinicId: invite.clinicId,
    role: invite.role,
    invitationId: result.id,
  };
}

export async function listClinicStaff(db: PrismaClient, ownerUserId: string) {
  const clinic = await requireOwnedClinic(db, ownerUserId);
  const rows = await db.clinicMembership.findMany({
    where: { clinicId: clinic.id },
    include: {
      user: { select: { id: true, email: true, name: true, phone: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((m) => ({
    membershipId: m.id,
    role: m.role,
    user: m.user,
    createdAt: m.createdAt.toISOString(),
  }));
}
