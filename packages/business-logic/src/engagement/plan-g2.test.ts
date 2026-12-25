import { describe, expect, it } from "vitest";
import {
  bmiLevel,
  bpLevel,
  checkAdvice,
  levelTone,
  scoreCheck,
  waistOptions,
} from "./health-checks";

describe("health checks", () => {
  it("scores the Indian Diabetes Risk Score", () => {
    expect(scoreCheck("idrs", [0, 0, 0, 0])).toMatchObject({
      score: 0,
      level: "low",
    });
    expect(scoreCheck("idrs", [1, 1, 0, 0])).toMatchObject({
      score: 30,
      level: "medium",
    });
    expect(scoreCheck("idrs", [1, 1, 1, 1])).toMatchObject({
      score: 50,
      level: "medium",
    });
    expect(scoreCheck("idrs", [2, 1, 1, 1])).toMatchObject({
      score: 60,
      level: "high",
    });
    expect(scoreCheck("idrs", [2, 2, 3, 2])).toMatchObject({
      score: 100,
      level: "high",
    });
  });

  it("scores PHQ-9 bands and flags question 9", () => {
    const nine = (v: number, last = 0) => [...Array(8).fill(v), last];
    expect(scoreCheck("phq9", nine(0))).toMatchObject({
      score: 0,
      level: "minimal",
      selfHarm: false,
    });
    expect(scoreCheck("phq9", [1, 1, 1, 1, 1, 0, 0, 0, 0])).toMatchObject({
      score: 5,
      level: "mild",
    });
    expect(scoreCheck("phq9", [2, 2, 2, 2, 2, 0, 0, 0, 0])).toMatchObject({
      score: 10,
      level: "moderate",
    });
    expect(scoreCheck("phq9", [3, 3, 3, 3, 3, 0, 0, 0, 0])).toMatchObject({
      score: 15,
      level: "modsevere",
    });
    expect(scoreCheck("phq9", nine(3, 3))).toMatchObject({
      score: 27,
      level: "severe",
      selfHarm: true,
    });
    expect(scoreCheck("phq9", nine(0, 1)).selfHarm).toBe(true);
  });

  it("scores GAD-7 bands", () => {
    expect(scoreCheck("gad7", [0, 0, 0, 0, 0, 0, 4 - 4])).toMatchObject({
      level: "minimal",
    });
    expect(scoreCheck("gad7", [1, 1, 1, 1, 1, 0, 0])).toMatchObject({
      score: 5,
      level: "mild",
    });
    expect(scoreCheck("gad7", [2, 2, 2, 2, 2, 0, 0])).toMatchObject({
      score: 10,
      level: "moderate",
    });
    expect(scoreCheck("gad7", [3, 3, 3, 3, 3, 0, 0])).toMatchObject({
      score: 15,
      level: "severe",
    });
  });

  it("rejects incomplete or out-of-range answers", () => {
    expect(() => scoreCheck("gad7", [0, 0, 0])).toThrow();
    expect(() => scoreCheck("idrs", [0, 0, 4, 0])).toThrow();
    expect(() => scoreCheck("phq9", [0, 0, 0, 0, 0, 0, 0, 0, 1.5])).toThrow();
  });

  it("uses sex-specific waist bands", () => {
    expect(waistOptions("male")[0]!.en).toContain("90 cm");
    expect(waistOptions("female")[0]!.en).toContain("80 cm");
    expect(waistOptions(null)[2]!.en).toContain("90 cm");
  });

  it("bands BP and BMI", () => {
    expect(bpLevel(118, 76)).toBe("normal");
    expect(bpLevel(128, 78)).toBe("raised");
    expect(bpLevel(142, 85)).toBe("high");
    expect(bpLevel(130, 92)).toBe("high");
    expect(bpLevel(185, 100)).toBe("veryHigh");
    expect(bpLevel(85, 55)).toBe("low");
    expect(bmiLevel(18)).toBe("under");
    expect(bmiLevel(22.9)).toBe("healthy");
    expect(bmiLevel(23.5)).toBe("over");
    expect(bmiLevel(26)).toBe("obese");
  });

  it("points to help for serious results", () => {
    expect(levelTone("severe")).toBe(3);
    expect(checkAdvice("phq9", "severe").en).toContain("14416");
    expect(checkAdvice("idrs", "high").href).toBe("/lab-tests");
    expect(checkAdvice("gad7", "minimal").href).toBeNull();
  });
});
