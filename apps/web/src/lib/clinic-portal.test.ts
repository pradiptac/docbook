import { describe, expect, it } from "vitest";
import { AuthorizationError } from "@docbook/business-logic";
import {
  clinicPortalGate,
  hasClinicPortalRole,
  isMissingClinicBranch,
} from "./clinic-portal";

describe("clinicPortalGate", () => {
  it("sends a super admin with no clinic to the admin clinic list", () => {
    expect(
      clinicPortalGate({
        roles: ["SUPER_ADMIN"],
        hasClinic: false,
        branchCount: 0,
      }),
    ).toEqual({ action: "redirect", href: "/admin/clinics" });
  });

  it("sends a super admin whose clinic has no branches to the admin clinic list", () => {
    expect(
      clinicPortalGate({
        roles: ["SUPER_ADMIN", "CLINIC_OWNER"],
        hasClinic: true,
        branchCount: 0,
      }),
    ).toEqual({ action: "redirect", href: "/admin/clinics" });
  });

  it("lets a super admin who belongs to a clinic with a branch into the portal", () => {
    expect(
      clinicPortalGate({
        roles: ["SUPER_ADMIN"],
        hasClinic: true,
        branchCount: 1,
      }),
    ).toEqual({ action: "render" });
  });

  it("sends a clinic owner with no clinic to onboarding", () => {
    expect(
      clinicPortalGate({
        roles: ["CLINIC_OWNER"],
        hasClinic: false,
        branchCount: 0,
      }),
    ).toEqual({ action: "redirect", href: "/register/clinic" });
  });

  it("uses an empty state for a clinic member whose clinic has no branches", () => {
    expect(
      clinicPortalGate({
        roles: ["CLINIC_OWNER"],
        hasClinic: true,
        branchCount: 0,
      }),
    ).toEqual({ action: "empty" });
    expect(
      clinicPortalGate({
        roles: ["CLINIC_STAFF"],
        hasClinic: true,
        branchCount: 0,
      }),
    ).toEqual({ action: "empty" });
  });

  it("sends clinic staff with no membership to forbidden", () => {
    expect(
      clinicPortalGate({
        roles: ["CLINIC_STAFF"],
        hasClinic: false,
        branchCount: 0,
      }),
    ).toEqual({ action: "redirect", href: "/forbidden" });
  });

  it("renders the portal when a clinic owner has a branch", () => {
    expect(
      clinicPortalGate({
        roles: ["CLINIC_OWNER", "PATIENT"],
        hasClinic: true,
        branchCount: 2,
      }),
    ).toEqual({ action: "render" });
  });
});

describe("isMissingClinicBranch", () => {
  it("matches branch and clinic 404s", () => {
    expect(
      isMissingClinicBranch(
        new AuthorizationError("BRANCH_NOT_FOUND", "Clinic branch not found.", 404),
      ),
    ).toBe(true);
    expect(
      isMissingClinicBranch(
        new AuthorizationError("CLINIC_NOT_FOUND", "Clinic membership not found.", 404),
      ),
    ).toBe(true);
  });

  it("ignores other failures", () => {
    expect(
      isMissingClinicBranch(
        new AuthorizationError("FORBIDDEN", "No.", 403),
      ),
    ).toBe(false);
    expect(isMissingClinicBranch(new Error("BRANCH_NOT_FOUND"))).toBe(false);
  });
});

describe("hasClinicPortalRole", () => {
  it("accepts clinic roles and super admin", () => {
    expect(hasClinicPortalRole(["SUPER_ADMIN"])).toBe(true);
    expect(hasClinicPortalRole(["CLINIC_OWNER"])).toBe(true);
    expect(hasClinicPortalRole(["CLINIC_STAFF"])).toBe(true);
    expect(hasClinicPortalRole(["PATIENT"])).toBe(false);
  });
});
