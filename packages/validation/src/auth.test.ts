import { describe, expect, it } from "vitest";
import { registerBodySchema } from "./auth";

describe("registerBodySchema", () => {
  const base = {
    name: "Test User",
    email: "test@example.com",
    password: "password1",
  };

  it("accepts registration without phone", () => {
    expect(registerBodySchema.safeParse(base).success).toBe(true);
  });

  it("treats empty or null phone as omitted", () => {
    expect(
      registerBodySchema.safeParse({ ...base, phone: "" }).success,
    ).toBe(true);
    expect(
      registerBodySchema.safeParse({ ...base, phone: "   " }).success,
    ).toBe(true);
    expect(
      registerBodySchema.safeParse({ ...base, phone: null }).success,
    ).toBe(true);
  });

  it("accepts a valid phone", () => {
    const parsed = registerBodySchema.safeParse({
      ...base,
      phone: "+91 98765 43210",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.phone).toBe("+91 98765 43210");
  });

  it("rejects short phones and weak emails that pass loose client checks", () => {
    expect(
      registerBodySchema.safeParse({ ...base, phone: "123" }).success,
    ).toBe(false);
    expect(
      registerBodySchema.safeParse({ ...base, email: "test@test" }).success,
    ).toBe(false);
    expect(
      registerBodySchema.safeParse({ ...base, email: "a@b" }).success,
    ).toBe(false);
  });
});
