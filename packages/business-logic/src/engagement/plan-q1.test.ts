import { describe, expect, it } from "vitest";
import {
  SUGAR_DEFAULT_TARGETS as T,
  rateReadings,
  readTargets,
  sgBpLevel,
  sgSugarLevel,
  sugarAlert,
  sugarWeek,
  worstLevel,
} from "./sugar";

const at = (day: string, hh = "08:00") => new Date(`${day}T${hh}:00+05:30`);

describe("Plan Q1: Steady sugar", () => {
  it("rates sugar against the targets", () => {
    expect(sgSugarLevel(65, "fasting", T)).toBe("low");
    expect(sgSugarLevel(110, "fasting", T)).toBe("in");
    expect(sgSugarLevel(131, "fasting", T)).toBe("high");
    expect(sgSugarLevel(175, "after_meal", T)).toBe("in");
    expect(sgSugarLevel(190, "random", T)).toBe("high");
    expect(sgSugarLevel(320, "after_meal", T)).toBe("check");
  });

  it("rates BP against the targets", () => {
    expect(sgBpLevel(120, 80, T)).toBe("in");
    expect(sgBpLevel(140, 85, T)).toBe("high");
    expect(sgBpLevel(130, 92, T)).toBe("high");
    expect(sgBpLevel(185, 100, T)).toBe("check");
    expect(sgBpLevel(85, 55, T)).toBe("low");
    expect(worstLevel(["in", "high", "low"])).toBe("low");
    expect(worstLevel([])).toBeNull();
  });

  it("sums the week and picks today's alert", () => {
    const rows = rateReadings(
      [
        {
          id: "1",
          type: "sugar",
          value: 110,
          value2: null,
          context: "fasting",
          takenAt: at("2027-03-10"),
        },
        {
          id: "2",
          type: "sugar",
          value: 200,
          value2: null,
          context: "after_meal",
          takenAt: at("2027-03-10", "14:00"),
        },
        {
          id: "3",
          type: "sugar",
          value: 62,
          value2: null,
          context: "random",
          takenAt: at("2027-03-12", "11:00"),
        },
        {
          id: "4",
          type: "bp",
          value: 128,
          value2: 82,
          context: null,
          takenAt: at("2027-03-12"),
        },
        {
          id: "5",
          type: "sugar",
          value: 100,
          value2: null,
          context: "fasting",
          takenAt: at("2027-03-01"),
        },
      ],
      T,
    );
    const w = sugarWeek(rows, "2027-03-12");
    expect(w.daysLogged).toBe(2);
    expect(w.sugar).toMatchObject({
      count: 3,
      inRange: 1,
      pct: 33,
      lows: 1,
      avgFasting: 110,
      avgAfterMeal: 131,
    });
    expect(w.bp).toMatchObject({
      count: 1,
      inRange: 1,
      pct: 100,
      avgSys: 128,
      avgDia: 82,
    });
    expect(sugarAlert(rows, "2027-03-12")).toBe("lowSugar");
    expect(sugarAlert(rows, "2027-03-10")).toBeNull();
  });

  it("checks target changes", () => {
    expect(readTargets({ fastingHigh: 140, sysHigh: 130 }, T)).toMatchObject({
      fastingHigh: 140,
      sysHigh: 130,
      diaHigh: 90,
    });
    expect(() => readTargets({ sysHigh: 200 }, T)).toThrow(
      /between 110 and 160/,
    );
    expect(() => readTargets({ fastingLow: 110, fastingHigh: 105 }, T)).toThrow(
      /lower number first/,
    );
  });
});
