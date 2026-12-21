import { describe, expect, it } from "vitest";
import { acceptAssistantInviteSchema, careVitalsSchema, inviteAssistantSchema } from "./doctor-assistant";

describe("inviteAssistantSchema", () => {
  it("needs an email and at least one permission", () => {
    expect(inviteAssistantSchema.safeParse({ email: "pa@example.com", permissions: ["queue"] }).success).toBe(true);
    expect(inviteAssistantSchema.safeParse({ email: "pa@example.com", permissions: [] }).success).toBe(false);
    expect(inviteAssistantSchema.safeParse({ email: "nope", permissions: ["queue"] }).success).toBe(false);
  });

  it("accepts only invite tokens of the right shape", () => {
    expect(acceptAssistantInviteSchema.safeParse({ token: "a".repeat(48) }).success).toBe(true);
    expect(acceptAssistantInviteSchema.safeParse({ token: "xyz" }).success).toBe(false);
  });
});

describe("careVitalsSchema", () => {
  it("takes numbers or numeric strings", () => {
    const r = careVitalsSchema.safeParse({ systolic: "120", diastolic: 80, pulse: "72", weightKg: "64.5" });
    expect(r.success && r.data).toMatchObject({ systolic: 120, diastolic: 80, pulse: 72, weightKg: 64.5 });
  });

  it("treats blanks as not taken", () => {
    const r = careVitalsSchema.safeParse({ pulse: "70", systolic: "", diastolic: null });
    expect(r.success && r.data).toMatchObject({ pulse: 70, systolic: null, diastolic: null });
  });

  it("needs at least one reading", () => {
    expect(careVitalsSchema.safeParse({}).success).toBe(false);
  });

  it("needs both blood pressure numbers", () => {
    expect(careVitalsSchema.safeParse({ systolic: 120 }).success).toBe(false);
  });

  it("rejects readings out of range", () => {
    expect(careVitalsSchema.safeParse({ pulse: 900 }).success).toBe(false);
    expect(careVitalsSchema.safeParse({ weightKg: "abc" }).success).toBe(false);
  });
});
