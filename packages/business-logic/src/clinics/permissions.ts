import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";

export const STAFF_PERMISSIONS = [
  "queue:manage",
  "billing:read",
  "settings:manage",
  "inventory:manage",
] as const;

export type StaffPermission = (typeof STAFF_PERMISSIONS)[number];

export function isStaffPermission(value: string): value is StaffPermission {
  return (STAFF_PERMISSIONS as readonly string[]).includes(value);
}

export function normalizeStaffPermissions(
  input: string[] | undefined,
): StaffPermission[] {
  if (!input?.length) return [];
  const out = new Set<StaffPermission>();
  for (const raw of input) {
    const key = raw.trim().toLowerCase();
    if (isStaffPermission(key)) out.add(key);
  }
  return [...out];
}

/** OWNER always passes; STAFF needs the named permission. */
export async function assertClinicPermission(
  db: PrismaClient,
  userId: string,
  clinicId: string,
  permission: StaffPermission,
) {
  const membership = await db.clinicMembership.findUnique({
    where: { clinicId_userId: { clinicId, userId } },
  });
  if (!membership) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "You are not a member of this clinic.",
      403,
    );
  }
  if (membership.role === "OWNER") return membership;
  if (membership.permissions.includes(permission)) return membership;
  throw new AuthorizationError(
    "FORBIDDEN",
    `Missing clinic permission: ${permission}`,
    403,
  );
}

export async function updateStaffPermissions(
  db: PrismaClient,
  ownerUserId: string,
  membershipId: string,
  permissions: string[],
) {
  const membership = await db.clinicMembership.findUnique({
    where: { id: membershipId },
    include: { clinic: { include: { memberships: true } } },
  });
  if (!membership) {
    throw new AuthorizationError("NOT_FOUND", "Membership not found.", 404);
  }
  const owner = membership.clinic.memberships.find(
    (m) => m.userId === ownerUserId && m.role === "OWNER",
  );
  if (!owner) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "Only clinic owners can update staff permissions.",
      403,
    );
  }
  const normalized = normalizeStaffPermissions(permissions);
  const updated = await db.clinicMembership.update({
    where: { id: membershipId },
    data: { permissions: normalized },
  });
  await db.auditLog.create({
    data: {
      actorId: ownerUserId,
      action: "clinic.staff_permissions_updated",
      entityType: "clinic_membership",
      entityId: updated.id,
      metadata: { permissions: normalized },
    },
  });
  return {
    id: updated.id,
    userId: updated.userId,
    role: updated.role,
    permissions: updated.permissions,
  };
}
