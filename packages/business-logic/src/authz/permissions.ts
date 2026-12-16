import type { UserRole } from "@docbook/shared-types";

export class AuthorizationError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 403) {
    super(message);
    this.name = "AuthorizationError";
    this.code = code;
    this.status = status;
  }
}

export function hasRole(roles: readonly UserRole[], role: UserRole): boolean {
  return roles.includes(role);
}

export function hasAnyRole(
  roles: readonly UserRole[],
  required: readonly UserRole[],
): boolean {
  return required.some((role) => roles.includes(role));
}

export function requireRoles(
  roles: readonly UserRole[],
  required: readonly UserRole[],
): void {
  if (!hasAnyRole(roles, required)) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "You do not have permission to access this resource.",
      403,
    );
  }
}

/** Never elevate from client input — only server-resolved roles pass here. */
export function assertNoClientRoleEscalation(
  requestedRoles: unknown,
): asserts requestedRoles is undefined {
  if (requestedRoles !== undefined && requestedRoles !== null) {
    throw new AuthorizationError(
      "ROLE_ESCALATION_REJECTED",
      "Client-supplied roles are not accepted.",
      400,
    );
  }
}

export function canAccessUserResource(
  actorId: string,
  resourceOwnerId: string,
  actorRoles: readonly UserRole[],
): boolean {
  if (actorId === resourceOwnerId) return true;
  return hasRole(actorRoles, "SUPER_ADMIN");
}

export function requireUserResourceAccess(
  actorId: string,
  resourceOwnerId: string,
  actorRoles: readonly UserRole[],
): void {
  if (!canAccessUserResource(actorId, resourceOwnerId, actorRoles)) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "You cannot access another user's resource.",
      403,
    );
  }
}
