import { describe, expect, it } from "vitest";
import { isPublicLowercasePath } from "./lowercase-path";

describe("isPublicLowercasePath", () => {
  it("lowercases public profiles and place pages", () => {
    expect(isPublicLowercasePath("/doctor/Dr-Sharma")).toBe(true);
    expect(isPublicLowercasePath("/clinic/Care-Clinic/Indiranagar")).toBe(true);
    expect(isPublicLowercasePath("/india/West-Bengal/Kolkata")).toBe(true);
    expect(isPublicLowercasePath("/book/Dr-Sharma")).toBe(true);
  });

  it("keeps case-sensitive ids on private pages", () => {
    expect(isPublicLowercasePath("/doctor/patients/lHEQEp8CZLNf0RNePbr1P9t3R7IQfT3G%3A")).toBe(false);
    expect(isPublicLowercasePath("/clinic/patients/lHEQEp8CZLNf0RNePbr1P9t3R7IQfT3G%3A")).toBe(false);
    expect(isPublicLowercasePath("/admin/users/AbC")).toBe(false);
    expect(isPublicLowercasePath("/patient/visit/AbC")).toBe(false);
    expect(isPublicLowercasePath("/book/confirmed/AbC")).toBe(false);
    expect(isPublicLowercasePath("/pay/AbC")).toBe(false);
    expect(isPublicLowercasePath("/lobby/Care/Main")).toBe(false);
  });
});
