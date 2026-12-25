import { describe, expect, it } from "vitest";
import {
  certificateEligible,
  feedbackSummary,
  istDateLabel,
  readingText,
} from "./camp-after";
import { pointsTable } from "./care-points";

describe("Plan K3: after the camp", () => {
  it("gives a certificate for a class series attended three quarters of the time, once it ends", () => {
    expect(certificateEligible("class", 4, 3, true)).toBe(true);
    expect(certificateEligible("class", 4, 2, true)).toBe(false);
    expect(certificateEligible("class", 4, 4, false)).toBe(false);
    expect(certificateEligible("camp", 1, 1, true)).toBe(false);
    expect(certificateEligible("class", 5, 4, true)).toBe(true);
    expect(certificateEligible("class", 0, 0, true)).toBe(false);
  });

  it("summarises feedback", () => {
    expect(feedbackSummary([])).toEqual({
      count: 0,
      average: null,
      stars: [0, 0, 0, 0, 0],
      recommendPct: null,
    });
    const s = feedbackSummary([
      { rating: 5, recommend: true },
      { rating: 4, recommend: true },
      { rating: 4, recommend: false },
      { rating: 2, recommend: null },
    ]);
    expect(s.count).toBe(4);
    expect(s.average).toBe(3.8);
    expect(s.stars).toEqual([0, 1, 0, 2, 1]);
    expect(s.recommendPct).toBe(67);
  });

  it("writes readings in plain words", () => {
    expect(
      readingText({
        systolic: 150,
        diastolic: 95,
        sugar: 210,
        sugarContextLabel: "Any time",
        bmi: 27.7,
        weightKg: 80,
      }),
    ).toBe("BP 150/95, sugar 210 (any time), BMI 27.7");
    expect(
      readingText({ systolic: null, diastolic: null, sugar: null, bmi: null, weightKg: 62 }),
    ).toBe("weight 62 kg");
  });

  it("shows dates as dd/mm/yyyy in India time", () => {
    expect(istDateLabel(new Date("2026-12-24T19:00:00Z"))).toBe("25/12/2026");
  });

  it("awards care points for coming to a camp", () => {
    expect(pointsTable(20).event).toBe(10);
  });
});
