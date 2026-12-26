import { describe, expect, it } from "vitest";
import {
  a1cPointDays,
  steadySugarWeeks,
  sugarSummaryLine,
  type SugarFacts,
} from "./sugar-rewards";

const facts = (o: Partial<SugarFacts> = {}): SugarFacts => ({
  readings: 20,
  days: 12,
  sugar: 10,
  sugarIn: 8,
  bp: 10,
  bpIn: 7,
  lows: 1,
  fastingAvg: 118,
  bpAvg: { sys: 132, dia: 84 },
  a1c: 7.1,
  a1cTests: 1,
  ...o,
});

describe("Plan Q3: Steady sugar rewards and family", () => {
  it("rewards a finished Monday-to-Sunday week with readings on 5 days", () => {
    // 2027-01-04 is a Monday.
    const five = [
      "2027-01-04",
      "2027-01-05",
      "2027-01-06",
      "2027-01-08",
      "2027-01-10",
      "2027-01-10",
    ];
    expect(steadySugarWeeks(five, "2027-01-11")).toEqual(["2027-01-04"]);
    expect(steadySugarWeeks(five, "2027-01-10")).toEqual([]);
    expect(steadySugarWeeks(five.slice(0, 4), "2027-01-11")).toEqual([]);
  });

  it("rewards HbA1c at most once every 80 days", () => {
    expect(
      a1cPointDays(["2027-01-01", "2027-02-01", "2027-03-25", "2027-03-25"]),
    ).toEqual(["2027-01-01", "2027-03-25"]);
  });

  it("tells family the share in range, and the numbers only when shared", () => {
    const plain = sugarSummaryLine(facts(), false)!;
    expect(plain).toBe(
      "Logged 20 sugar and BP readings on 12 days: 80% of sugar readings and 70% of BP readings in range.",
    );
    expect(plain).not.toMatch(/118|132|7\.1/);
    expect(sugarSummaryLine(facts(), true)).toBe(
      "Logged 20 sugar and BP readings on 12 days: 80% of sugar readings and 70% of BP readings in range; average fasting sugar 118 mg/dL, average BP 132/84, 1 low sugar, HbA1c 7.1%.",
    );
    expect(
      sugarSummaryLine(
        facts({ bp: 0, bpIn: 0, readings: 1, days: 1, sugar: 1, sugarIn: 1 }),
        false,
      ),
    ).toBe(
      "Logged 1 sugar and BP reading on 1 day: 100% of sugar readings in range.",
    );
    expect(sugarSummaryLine(facts({ readings: 0 }), true)).toBeNull();
  });
});
