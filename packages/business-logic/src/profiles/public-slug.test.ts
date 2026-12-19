import { describe, expect, it } from "vitest";
import { nextSlugChangeAt, normalizeSlugInput, slugFormatProblem } from "./public-slug";

describe("public page addresses", () => {
  it("normalizes typed text", () => {
    expect(normalizeSlugInput("  Dr. Asha  Rao ")).toBe("dr-asha-rao");
    expect(normalizeSlugInput("Sūnrise__Clinic!!")).toBe("sunrise-clinic");
    expect(normalizeSlugInput("--a--b--")).toBe("a-b");
  });

  it("rejects bad, short, numeric and reserved addresses", () => {
    expect(slugFormatProblem("ab", "doctor")).toBe("too_short");
    expect(slugFormatProblem("a".repeat(41), "doctor")).toBe("too_long");
    expect(slugFormatProblem("Asha", "doctor")).toBe("invalid");
    expect(slugFormatProblem("asha--rao", "doctor")).toBe("invalid");
    expect(slugFormatProblem("12345", "clinic")).toBe("invalid");
    expect(slugFormatProblem("settings", "doctor")).toBe("reserved");
    expect(slugFormatProblem("telemedicine", "clinic")).toBe("reserved");
    expect(slugFormatProblem("staff", "doctor")).toBe("reserved");
    expect(slugFormatProblem("dr-asha-rao", "doctor")).toBeNull();
  });

  it("applies a 30-day change limit", () => {
    expect(nextSlugChangeAt(null)).toBeNull();
    expect(nextSlugChangeAt(new Date(Date.now() - 31 * 86_400_000))).toBeNull();
    expect(nextSlugChangeAt(new Date())?.getTime()).toBeGreaterThan(Date.now() + 29 * 86_400_000);
  });
});
