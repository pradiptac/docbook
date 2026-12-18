import { AuthorizationError } from "@docbook/business-logic";

export type ClinicPortalRedirect =
  | "/admin/clinics"
  | "/register/clinic"
  | "/forbidden";

export type ClinicPortalGate =
  | { action: "render" }
  | { action: "empty" }
  | { action: "redirect"; href: ClinicPortalRedirect };

/**
 * What a clinic portal page should do for this user.
 *
 * A super admin with no clinic, or a clinic that has no branches, goes to
 * the admin clinic list. Clinic owners without a clinic continue onboarding.
 * A clinic member whose clinic has no branches gets an empty state so pages
 * never call queue APIs that throw BRANCH_NOT_FOUND.
 */
export function clinicPortalGate(input: {
  roles: readonly string[];
  hasClinic: boolean;
  branchCount: number;
}): ClinicPortalGate {
  const superAdmin = input.roles.includes("SUPER_ADMIN");
  const owner = input.roles.includes("CLINIC_OWNER");

  if (!input.hasClinic) {
    if (superAdmin) return { action: "redirect", href: "/admin/clinics" };
    if (owner) return { action: "redirect", href: "/register/clinic" };
    return { action: "redirect", href: "/forbidden" };
  }

  if (input.branchCount === 0) {
    if (superAdmin) return { action: "redirect", href: "/admin/clinics" };
    return { action: "empty" };
  }

  return { action: "render" };
}

export function hasClinicPortalRole(roles: readonly string[]): boolean {
  return (
    roles.includes("CLINIC_OWNER") ||
    roles.includes("CLINIC_STAFF") ||
    roles.includes("SUPER_ADMIN")
  );
}

/** True for the 404s clinic portal pages must not leave unhandled. */
export function isMissingClinicBranch(
  error: unknown,
): error is AuthorizationError {
  return (
    error instanceof AuthorizationError &&
    (error.code === "BRANCH_NOT_FOUND" || error.code === "CLINIC_NOT_FOUND")
  );
}
