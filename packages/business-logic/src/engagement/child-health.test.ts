import { describe, expect, it } from "vitest";
import {
  chartCurves,
  chartWindow,
  growthFlags,
  lmsAt,
  MILESTONES,
  milestoneState,
  percentileFromZ,
  valueAtZ,
  zScore,
  type GrowthPoint,
} from "./child-health";

describe("WHO growth maths", () => {
  it("reads the WHO medians", () => {
    expect(lmsAt("male", "weight", 0)![1]).toBeCloseTo(3.3464, 4);
    expect(lmsAt("female", "head", 0)![1]).toBeCloseTo(33.8787, 4);
    expect(lmsAt("male", "height", 12)![1]).toBeCloseTo(75.7488, 4);
    expect(lmsAt("female", "height", 228)![1]).toBeCloseTo(163.1548, 4);
    expect(lmsAt("male", "weight", 61)).toBeNull();
  });

  it("reads between monthly rows", () => {
    const a = lmsAt("male", "weight", 6)![1];
    const b = lmsAt("male", "weight", 7)![1];
    expect(lmsAt("male", "weight", 6.5)![1]).toBeCloseTo((a + b) / 2, 6);
  });

  it("gives z = 0 at the median and round-trips values", () => {
    const lms = lmsAt("female", "weight", 9)!;
    expect(zScore(lms[1], lms)).toBeCloseTo(0, 6);
    for (const z of [-2.5, -1, 0.7, 2.2])
      expect(zScore(valueAtZ(lms, z), lms)).toBeCloseTo(z, 6);
  });

  it("matches the WHO table at -2 SD for a 12-month-old boy (7.7 kg)", () => {
    expect(valueAtZ(lmsAt("male", "weight", 12)!, -2)).toBeCloseTo(7.7, 1);
  });

  it("stretches the tail beyond 3 SD the WHO way", () => {
    const lms = lmsAt("male", "weight", 12)!;
    const sd3 = valueAtZ(lms, 3);
    const sd23 = sd3 - valueAtZ(lms, 2);
    expect(zScore(sd3 + sd23, lms)).toBeCloseTo(4, 6);
  });

  it("turns z into percentiles", () => {
    expect(percentileFromZ(0)).toBe(50);
    expect(percentileFromZ(-1.881)).toBeCloseTo(3, 0);
    expect(percentileFromZ(1.036)).toBeCloseTo(85, 0);
    expect(percentileFromZ(-9)).toBe(0.1);
  });
});

describe("charts", () => {
  it("picks a window by age and stops weight at five", () => {
    expect(chartWindow("weight", 7)).toEqual([0, 24]);
    expect(chartWindow("weight", 40)).toEqual([0, 60]);
    expect(chartWindow("weight", 80)).toBeNull();
    expect(chartWindow("height", 80)).toEqual([60, 120]);
  });

  it("draws five rising lines", () => {
    const c = chartCurves("female", "height", [0, 24]);
    expect(c.map((l) => l.p)).toEqual([3, 15, 50, 85, 97]);
    expect(c[0]!.points).toHaveLength(25);
    expect(c[0]!.points[0]![1]).toBeLessThan(c[4]!.points[0]![1]);
    expect(c[2]!.points[24]![1]).toBeGreaterThan(c[2]!.points[0]![1]);
  });
});

function pt(months: number, z: number): GrowthPoint {
  return {
    on: `2026-${String(1 + Math.floor(months % 12)).padStart(2, "0")}-01`,
    months,
    value: 1,
    z,
    percentile: percentileFromZ(z),
    source: "home",
  };
}

describe("growth messages", () => {
  it("says nothing for a steady child", () => {
    expect(
      growthFlags("weight", [pt(3, 0.2), pt(6, 0.1), pt(9, 0)], "Riya"),
    ).toEqual([]);
  });

  it("points to the doctor when far below the usual range", () => {
    const f = growthFlags("weight", [pt(9, -2.4)], "Riya");
    expect(f[0]!.tone).toBe("watch");
    expect(f[0]!.text).toMatch(/lighter than most/);
    expect(f[0]!.text).toMatch(/doctor/);
  });

  it("notices a drop across two chart lines", () => {
    const f = growthFlags("weight", [pt(2, 0.5), pt(8, -1)], "Riya");
    expect(f.some((x) => /dropped across two chart lines/.test(x.text))).toBe(
      true,
    );
  });

  it("ignores readings too close together or over a year apart", () => {
    expect(growthFlags("weight", [pt(7, 0.5), pt(8, -1)], "Riya")).toEqual([]);
    expect(growthFlags("weight", [pt(1, 0.5), pt(20, -1)], "Riya")).toEqual([]);
  });

  it("calls a tall child tall, without alarm", () => {
    expect(growthFlags("height", [pt(30, 2.3)], "Aarav")[0]!.tone).toBe("info");
  });
});

describe("milestones", () => {
  it("have unique keys and four areas at each age", () => {
    expect(new Set(MILESTONES.map((m) => m.key)).size).toBe(MILESTONES.length);
    const ages = [...new Set(MILESTONES.map((m) => m.months))];
    for (const a of ages)
      expect(
        new Set(MILESTONES.filter((m) => m.months === a).map((m) => m.domain))
          .size,
      ).toBe(4);
  });

  it("only points out a milestone three months after its age", () => {
    expect(milestoneState(9, 5, false)).toBe("later");
    expect(milestoneState(9, 8.5, false)).toBe("now");
    expect(milestoneState(9, 11, false)).toBe("now");
    expect(milestoneState(9, 12, false)).toBe("not_yet");
    expect(milestoneState(9, 12, true)).toBe("done");
  });
});
