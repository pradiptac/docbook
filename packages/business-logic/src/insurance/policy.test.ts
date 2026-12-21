import { describe, expect, it } from "vitest";
import {
  DEFAULT_INSURERS,
  chipsWithOverflow,
  findAcceptedPolicy,
  isPolicyCurrent,
  mergeAcceptedInsurerIds,
  normalizePolicyNumber,
  sanitizeInsurerIds,
  slugifyInsurer,
  validatePolicyInput,
} from "./policy";

const NOW = new Date("2026-12-21T10:00:00Z");

describe("validatePolicyInput", () => {
  it("accepts a normal policy", () => {
    expect(
      validatePolicyInput(
        { policyNumber: "p/123456/01/2026", holderName: "Asha Rao", validUntil: "2027-03-31" },
        { requireNumber: true, now: NOW },
      ),
    ).toEqual({ ok: true });
  });

  it("requires a number on create", () => {
    const r = validatePolicyInput({ holderName: "Asha" }, { requireNumber: true, now: NOW });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.field).toBe("policyNumber");
  });

  it("allows a missing number on edit", () => {
    expect(validatePolicyInput({ holderName: "Asha" }, { requireNumber: false, now: NOW }).ok).toBe(true);
  });

  it("rejects numbers that are too short, symbol-only or have no digit", () => {
    for (const n of ["12", "----", "ABCDEFG", "12#45"]) {
      expect(validatePolicyInput({ policyNumber: n }, { requireNumber: true, now: NOW }).ok).toBe(false);
    }
  });

  it("rejects bad dates and far-off dates", () => {
    for (const d of ["2026-02-30", "31-12-2027", "1990-01-01", "2099-01-01"]) {
      const r = validatePolicyInput({ policyNumber: "AB1234", validUntil: d }, { requireNumber: true, now: NOW });
      expect(r.ok).toBe(false);
    }
  });

  it("rejects a one-letter holder name", () => {
    expect(validatePolicyInput({ policyNumber: "AB1234", holderName: "A" }, { requireNumber: true }).ok).toBe(false);
  });
});

describe("policy helpers", () => {
  it("normalises policy numbers", () => {
    expect(normalizePolicyNumber("  ab 12   34 ")).toBe("AB 12 34");
  });

  it("treats today and future end dates as current", () => {
    expect(isPolicyCurrent(null, NOW)).toBe(true);
    expect(isPolicyCurrent(new Date("2026-12-21T00:00:00Z"), NOW)).toBe(true);
    expect(isPolicyCurrent(new Date("2026-12-20T00:00:00Z"), NOW)).toBe(false);
  });

  it("slugifies insurer names", () => {
    expect(slugifyInsurer("Ayushman Bharat PM-JAY")).toBe("ayushman-bharat-pm-jay");
    expect(new Set(DEFAULT_INSURERS.map((i) => slugifyInsurer(i.name))).size).toBe(DEFAULT_INSURERS.length);
  });

  it("caps chips and counts the rest", () => {
    expect(chipsWithOverflow([1, 2, 3], 8)).toEqual({ shown: [1, 2, 3], more: 0 });
    expect(chipsWithOverflow(Array.from({ length: 11 }, (_, i) => i), 8).more).toBe(3);
  });
});

describe("accepted insurer matching", () => {
  it("merges doctor and clinic lists without duplicates", () => {
    expect(mergeAcceptedInsurerIds(["a", "b"], [["b", "c"], null, ["", "d"]])).toEqual(["a", "b", "c", "d"]);
    expect(mergeAcceptedInsurerIds(null, [])).toEqual([]);
  });

  it("finds the first current accepted policy", () => {
    const policies = [
      { id: "1", providerId: "x", validUntil: null },
      { id: "2", providerId: "a", validUntil: new Date("2025-01-01T00:00:00Z") },
      { id: "3", providerId: "b", validUntil: new Date("2027-01-01T00:00:00Z") },
    ];
    expect(findAcceptedPolicy(policies, ["a", "b"], NOW)?.id).toBe("3");
    expect(findAcceptedPolicy(policies, ["a"], NOW)).toBeNull();
    expect(findAcceptedPolicy(policies, [], NOW)).toBeNull();
  });

  it("keeps only known insurer ids", () => {
    expect(sanitizeInsurerIds([" a", "b", "a", "zz"], ["a", "b"])).toEqual(["a", "b"]);
  });
});
