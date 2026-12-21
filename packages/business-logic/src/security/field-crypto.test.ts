import { describe, expect, it } from "vitest";
import { decryptField, encryptField, hashToken, last4, newToken } from "./field-crypto";

describe("field crypto", () => {
  it("round-trips and never stores the plain value", () => {
    const enc = encryptField("123456789012");
    expect(enc).not.toContain("123456789012");
    expect(decryptField(enc)).toBe("123456789012");
  });
  it("rejects tampered data", () => {
    const enc = encryptField("abc");
    expect(() => decryptField(enc.slice(0, -2) + "00")).toThrow();
  });
  it("helpers", () => {
    expect(last4("1234 5678 9012")).toBe("9012");
    expect(hashToken("t")).toBe(hashToken("t"));
    expect(newToken()).toMatch(/^[A-Za-z0-9_-]{32}$/);
  });
});
