import { describe, expect, it } from "vitest";
import {
  RISK_QUESTIONS,
  SAFETY_ITEMS,
  readFall,
  readSafetyAnswers,
  riskScore,
  safetyProgress,
} from "./falls";

describe("Plan M2: falls and home safety", () => {
  it("scores the STEADI questions (max 14, falls and aids count 2)", () => {
    expect(RISK_QUESTIONS).toHaveLength(12);
    expect(riskScore(RISK_QUESTIONS.map((q) => q.key))).toBe(14);
    expect(riskScore(["fell", "aid"])).toBe(4);
    expect(riskScore(["unsteady", "unsteady", "nope"])).toBe(1);
  });

  it("keeps only known checklist answers and counts progress", () => {
    const a = readSafetyAnswers({
      clear_paths: "yes",
      rugs: "no",
      stair_rails: "na",
      grab_bars: "maybe",
      junk: "yes",
    });
    expect(a).toEqual({ clear_paths: "yes", rugs: "no", stair_rails: "na" });
    const p = safetyProgress(a);
    expect(p).toMatchObject({
      answered: 3,
      total: SAFETY_ITEMS.length,
      safe: 1,
    });
    expect(p.of).toBe(SAFETY_ITEMS.length - 1);
    expect(p.toFix).toEqual(["rugs"]);
    expect(readSafetyAnswers(["x"])).toEqual({});
  });

  it("reads a fall and refuses bad ones", () => {
    const today = "2026-12-26";
    expect(readFall({ place: "bathroom" }, today)).toEqual({
      day: today,
      minute: null,
      place: "bathroom",
      hurt: "none",
      gotUp: true,
      note: null,
    });
    expect(
      readFall(
        {
          place: "stairs",
          hurt: "care",
          gotUp: false,
          day: "2026-12-20",
          minute: 450,
          note: "  slipped ",
        },
        today,
      ),
    ).toMatchObject({
      hurt: "care",
      gotUp: false,
      minute: 450,
      note: "slipped",
    });
    expect(() => readFall({ place: "roof" }, today)).toThrow();
    expect(() => readFall({ place: "bedroom", hurt: "bad" }, today)).toThrow();
    expect(() =>
      readFall({ place: "bedroom", day: "2026-12-27" }, today),
    ).toThrow();
    expect(() =>
      readFall({ place: "bedroom", day: "2025-01-01" }, today),
    ).toThrow();
    expect(() => readFall({ place: "bedroom", minute: 1440 }, today)).toThrow();
  });
});
