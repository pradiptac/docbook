import { describe, expect, it } from "vitest";
import { accountPathForHome, homePathForRoles, safeCallbackPath } from "./role-home";

describe("homePathForRoles", () => {
  it("maps each role to its portal", () => {
    expect(homePathForRoles(["SUPER_ADMIN"])).toBe("/admin");
    expect(homePathForRoles(["DOCTOR"])).toBe("/doctor");
    expect(homePathForRoles(["CLINIC_OWNER"])).toBe("/clinic");
    expect(homePathForRoles(["CLINIC_STAFF"])).toBe("/clinic");
    expect(homePathForRoles(["PATIENT"])).toBe("/patient");
  });

  it("prefers the most privileged role", () => {
    expect(homePathForRoles(["PATIENT", "DOCTOR", "SUPER_ADMIN"])).toBe(
      "/admin",
    );
    expect(homePathForRoles(["PATIENT", "CLINIC_STAFF", "DOCTOR"])).toBe(
      "/doctor",
    );
    expect(homePathForRoles(["PATIENT", "CLINIC_OWNER"])).toBe("/clinic");
  });

  it("falls back to /patient", () => {
    expect(homePathForRoles([])).toBe("/patient");
    expect(homePathForRoles(undefined)).toBe("/patient");
  });
});

describe("tourism coordinator", () => {
  it("sends nobody with another role somewhere new", () => {
    for (const roles of [
      ["SUPER_ADMIN"],
      ["DOCTOR"],
      ["CLINIC_OWNER"],
      ["CLINIC_STAFF"],
      ["DOCTOR_ASSISTANT"],
      ["PATIENT"],
      ["PATIENT", "DOCTOR"],
      ["PATIENT", "DOCTOR_ASSISTANT"],
    ]) {
      const before = homePathForRoles(roles);
      expect(homePathForRoles([...roles, "TOURISM_COORDINATOR"])).toBe(before);
      expect(homePathForRoles(["TOURISM_COORDINATOR", ...roles])).toBe(before);
    }
  });

  it("gives someone with only this role their own area", () => {
    expect(homePathForRoles(["TOURISM_COORDINATOR"])).toBe("/coordinator");
    expect(accountPathForHome("/coordinator")).toBe("/coordinator/account");
  });
});

describe("travel partner", () => {
  it("sends nobody with another role somewhere new", () => {
    for (const roles of [["SUPER_ADMIN"], ["DOCTOR"], ["CLINIC_OWNER"], ["CLINIC_STAFF"], ["DOCTOR_ASSISTANT"], ["TOURISM_COORDINATOR"], ["PATIENT"], ["PATIENT", "DOCTOR"]]) {
      const before = homePathForRoles(roles);
      expect(homePathForRoles([...roles, "TOURISM_PARTNER"])).toBe(before);
      expect(homePathForRoles(["TOURISM_PARTNER", ...roles])).toBe(before);
    }
  });

  it("gives someone with only this role their own area", () => {
    expect(homePathForRoles(["TOURISM_PARTNER"])).toBe("/partner");
    expect(accountPathForHome("/partner")).toBe("/partner/account");
  });
});

describe("safeCallbackPath", () => {
  it("accepts same-origin relative paths", () => {
    expect(safeCallbackPath("/doctor/appointments?d=1", "/x")).toBe(
      "/doctor/appointments?d=1",
    );
  });

  it("rejects open redirects", () => {
    for (const raw of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "evil",
      "/foo?u=https://evil",
      "/a\nb",
    ]) {
      expect(safeCallbackPath(raw, "/fallback")).toBe("/fallback");
    }
  });

  it("uses the fallback when empty", () => {
    expect(safeCallbackPath(null, "/patient")).toBe("/patient");
    expect(safeCallbackPath("", "/patient")).toBe("/patient");
  });
});
