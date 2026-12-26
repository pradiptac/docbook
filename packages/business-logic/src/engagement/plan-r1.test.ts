import { describe, expect, it } from "vitest";
import {
  JT_AREA_LIST,
  jointWeek,
  jtAlert,
  jtBadRun,
  jtExerciseSet,
  jtPainBand,
  type JtDayRow,
} from "./joints";
import { exAddDays } from "./exercises";

const T = "2027-10-10";
const d = (
  n: number,
  pain: number | null,
  more: Partial<JtDayRow> = {},
): JtDayRow => ({
  day: exAddDays(T, -n),
  pain,
  exercised: false,
  flare: false,
  ...more,
});

describe("Plan R1: Easy joints", () => {
  it("puts pain in a band", () => {
    expect(jtPainBand(0)).toBe("mild");
    expect(jtPainBand(3)).toBe("mild");
    expect(jtPainBand(4)).toBe("moderate");
    expect(jtPainBand(6)).toBe("moderate");
    expect(jtPainBand(7)).toBe("severe");
    expect(jtPainBand(10)).toBe("severe");
    expect(jtPainBand(null)).toBeNull();
  });

  it("sums the week with best, hardest day and trend", () => {
    const days = [
      d(0, 4, { exercised: true }),
      d(1, 2, { exercised: true }),
      d(3, 6, { flare: true }),
      d(5, 4),
      d(6, null, { exercised: true }),
      // Previous week: average 7.
      d(7, 7),
      d(9, 8),
      d(12, 6),
      // Too old.
      d(20, 10),
    ];
    const w = jointWeek(days, T);
    expect(w.daysNoted).toBe(4);
    expect(w.avgPain).toBe(4);
    expect(w.avgBand).toBe("moderate");
    expect(w.best).toEqual({
      day: "2027-10-09",
      label: "09/10/2027",
      pain: 2,
    });
    expect(w.worst?.label).toBe("07/10/2027");
    expect(w.exerciseDays).toBe(3);
    expect(w.flareDays).toBe(1);
    expect(w.prevAvg).toBe(7);
    expect(w.trend).toBe("better");
  });

  it("calls the trend same or worse by at least one point", () => {
    expect(jointWeek([d(0, 5), d(8, 4.5)], T).trend).toBe("same");
    expect(jointWeek([d(0, 6), d(8, 5)], T).trend).toBe("worse");
    expect(jointWeek([d(0, 6)], T).trend).toBeNull();
    expect(jointWeek([], T).best).toBeNull();
  });

  it("finds a run of hard days on 3 of the last 4 noted days", () => {
    expect(jtBadRun([d(0, 8), d(1, 7), d(3, 2), d(4, 9)])).toBe(true);
    expect(jtBadRun([d(0, 8), d(1, 3), d(2, 2), d(3, 9)])).toBe(false);
    // Days without a pain note are skipped.
    expect(jtBadRun([d(0, 7), d(1, null), d(2, 7), d(3, 7)])).toBe(true);
    // Older hard days beyond the last 4 noted days do not count.
    expect(jtBadRun([d(0, 2), d(1, 2), d(2, 8), d(3, 8), d(4, 8)])).toBe(false);
    expect(jtBadRun([d(0, 9), d(1, 9)])).toBe(false);
  });

  it("asks for a doctor today for weakness or bladder trouble", () => {
    expect(jtAlert([])).toBeNull();
    expect(jtAlert(["hot"])).toBe("soon");
    expect(jtAlert(["fever", "night"])).toBe("soon");
    expect(jtAlert(["numb"])).toBe("today");
    expect(jtAlert(["fall", "bladder"])).toBe("today");
    expect(jtAlert(["unknown"])).toBeNull();
  });

  it("builds the daily set from the library", () => {
    const set = jtExerciseSet(["back", "knee", "hip"]);
    expect(set.map((s) => s.area)).toEqual(["knee", "hip", "back"]);
    expect(set[0]!.items.map((i) => i.key)).toEqual([
      "quad_set",
      "straight_leg_raise",
      "sit_knee_straighten",
      "hamstring_stretch",
    ]);
    expect(set[1]!.items.length).toBeGreaterThan(0);
    expect(set[2]!.items[0]!.titleHi).toBeTruthy();
    expect(set[2]!.items[0]!.dose).toMatch(/day/);
    expect(JT_AREA_LIST.map((a) => a.key)).not.toContain("breathing");
  });
});
