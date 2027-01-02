import { describe, expect, it } from "vitest";
import { buildPhoneDays, coveredMinutes, dropRepeatedWorkouts, istDayOf, istDayStart } from "./phone-health";

describe("phone health days", () => {
  it("cuts days at midnight in India", () => {
    expect(istDayOf("2026-12-31T18:29:59Z")).toBe("2026-12-31");
    expect(istDayOf("2026-12-31T18:30:00Z")).toBe("2027-01-01");
    expect(istDayStart("2027-01-01").toISOString()).toBe("2026-12-31T18:30:00.000Z");
  });

  it("counts a night once when a phone and a watch both wrote it", () => {
    const night = [
      { start: "2027-01-01T17:30:00Z", end: "2027-01-02T00:30:00Z" },
      { start: "2027-01-01T18:00:00Z", end: "2027-01-02T00:45:00Z" },
      { start: "2027-01-01T19:00:00Z", end: "2027-01-01T20:00:00Z" },
      { start: "2027-01-02T08:00:00Z", end: "2027-01-02T08:30:00Z" },
    ];
    expect(coveredMinutes(night)).toBe(435 + 30);
    expect(coveredMinutes([])).toBe(0);
    // A stage from 10 to 11 pm belongs to the next morning.
    night.push({ start: "2027-01-01T16:30:00Z", end: "2027-01-01T17:30:00Z" });
    expect(buildPhoneDays({ sleep: night }, "2027-01-01", "2027-01-02")).toEqual([
      { date: "2027-01-01" },
      { date: "2027-01-02", sleepMinutes: 525 },
    ]);
  });

  it("keeps the longer of two workouts that are the same one, and both of two that only touch", () => {
    const w = (id: string, start: string, end: string) => ({
      id,
      kind: "Walk",
      start: `2027-01-01T${start}:00Z`,
      end: `2027-01-01T${end}:00Z`,
    });
    const list = [w("phone", "01:02", "01:30"), w("watch", "01:00", "01:31"), w("next", "01:29", "02:00"), w("bad", "03:00", "02:00")];
    expect(dropRepeatedWorkouts(list).map((x) => x.id)).toEqual(["watch", "next"]);
  });

  it("builds whole days and leaves out kinds that are off", () => {
    const days = buildPhoneDays(
      {
        steps: [{ date: "2027-01-02", value: 5400.4 }],
        distanceKm: [{ date: "2027-01-02", value: 3.21987 }],
        heart: [{ start: "2027-01-02T03:30:00Z", low: 60.2, avg: 71.6, high: 99 }],
        workouts: [],
        readings: [{ id: "r", type: "weight", value: 70, takenAt: "2027-01-01T20:00:00Z" }],
      },
      "2027-01-01",
      "2027-01-02",
    );
    expect(days[0]).toEqual({ date: "2027-01-01", heart: [], workouts: [], readings: [] });
    expect(days[1]).toMatchObject({ steps: 5400, distanceKm: 3.22, heart: [{ hour: 9, low: 60, avg: 72, high: 99 }] });
    expect(days[1]!.readings).toHaveLength(1);
    expect("sleepMinutes" in days[1]!).toBe(false);
  });
});
