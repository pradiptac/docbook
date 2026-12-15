import { describe, expect, it } from "vitest";
import {
  assertNoClientRoleEscalation,
  AuthorizationError,
  canAccessUserResource,
  hasRole,
  requireRoles,
  requireUserResourceAccess,
} from "./permissions";

describe("permissions", () => {
  it("detects roles", () => {
    expect(hasRole(["PATIENT"], "PATIENT")).toBe(true);
    expect(hasRole(["PATIENT"], "SUPER_ADMIN")).toBe(false);
  });

  it("rejects missing required roles", () => {
    expect(() => requireRoles(["PATIENT"], ["DOCTOR"])).toThrow(
      AuthorizationError,
    );
  });

  it("rejects client role escalation payloads", () => {
    expect(() => assertNoClientRoleEscalation(["SUPER_ADMIN"])).toThrow(
      AuthorizationError,
    );
    expect(() => assertNoClientRoleEscalation(undefined)).not.toThrow();
  });

  it("allows owner access and blocks cross-user access", () => {
    expect(canAccessUserResource("u1", "u1", ["PATIENT"])).toBe(true);
    expect(canAccessUserResource("u1", "u2", ["PATIENT"])).toBe(false);
    expect(canAccessUserResource("u1", "u2", ["SUPER_ADMIN"])).toBe(true);
    expect(() =>
      requireUserResourceAccess("u1", "u2", ["PATIENT"]),
    ).toThrow(AuthorizationError);
  });
});
