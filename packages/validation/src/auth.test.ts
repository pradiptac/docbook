import { describe, expect, it } from "vitest";
import { registerBodySchema } from "./auth";
import {
  indianMobileLocalDigits,
  isValidIndianMobile,
  phoneNumberSchema,
  toE164IndianMobile,
} from "./phone";

const base = {
  name: "Test User",
  email: "test@example.com",
  password: "Password1",
};

describe("registerBodySchema phone", () => {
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

  it("accepts a valid Indian mobile", () => {
    const parsed = registerBodySchema.safeParse({
      ...base,
      phone: "+91 98765 43210",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.phone).toBe("+91 98765 43210");
  });

  it("rejects short phones, landline-like, and oversized digit strings", () => {
    expect(
      registerBodySchema.safeParse({ ...base, phone: "123" }).success,
    ).toBe(false);
    expect(
      registerBodySchema.safeParse({ ...base, phone: "999999999999" }).success,
    ).toBe(false);
    expect(
      registerBodySchema.safeParse({ ...base, phone: "0123456789" }).success,
    ).toBe(false);
    expect(
      registerBodySchema.safeParse({ ...base, phone: "5876543210" }).success,
    ).toBe(false);
  });

  it("rejects weak emails that pass loose client checks", () => {
    expect(
      registerBodySchema.safeParse({ ...base, email: "a@b" }).success,
    ).toBe(false);
  });
});

describe("Indian mobile helpers", () => {
  it("normalizes prefixes to 10 local digits", () => {
    expect(indianMobileLocalDigits("+91 98765-43210")).toBe("9876543210");
    expect(indianMobileLocalDigits("09876543210")).toBe("9876543210");
    expect(indianMobileLocalDigits("919876543210")).toBe("9876543210");
  });

  it("validates first digit 6–9 and exact length 10", () => {
    expect(isValidIndianMobile("9876543210")).toBe(true);
    expect(isValidIndianMobile("999999999999")).toBe(false);
    expect(isValidIndianMobile("1234567890")).toBe(false);
    expect(phoneNumberSchema.safeParse("6123456789").success).toBe(true);
  });

  it("builds +91 E.164", () => {
    expect(toE164IndianMobile("9876543210")).toBe("+919876543210");
    expect(toE164IndianMobile("999999999999")).toBeNull();
  });
});
