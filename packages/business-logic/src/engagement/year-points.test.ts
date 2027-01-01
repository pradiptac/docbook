import { describe, expect, it } from "vitest";
import { longestStreak, monthly, reviewYear, yearDayRange, yearRange } from "./year";
import { earningReadingDays, earningVaccines, pointsTable } from "./care-points";

describe("year in review helpers", () => {
  it("shows last year's recap during January", () => {
    expect(reviewYear(new Date("2027-01-10T06:00:00Z"))).toBe(2026);
    expect(reviewYear(new Date("2026-12-24T06:00:00Z"))).toBe(2026);
    // 31/12 23:00 UTC is already 1 January in India.
    expect(reviewYear(new Date("2026-12-31T19:00:00Z"))).toBe(2026);
  });
  it("uses IST year bounds", () => {
    expect(yearRange(2026).start.toISOString()).toBe(
      "2025-12-31T18:30:00.000Z",
    );
  });
  it("finds the longest run of days", () => {
    expect(longestStreak([])).toBe(0);
    expect(
      longestStreak([
        "2026-03-01",
        "2026-03-02",
        "2026-03-02",
        "2026-03-04",
        "2026-03-05",
        "2026-03-06",
      ]),
    ).toBe(3);
    expect(longestStreak(["2026-02-28", "2026-03-01"])).toBe(2);
  });
  it("counts by IST month", () => {
    const m = monthly([
      new Date("2026-01-31T19:00:00Z"),
      new Date("2026-02-10T05:00:00Z"),
      new Date("2026-05-01T05:00:00Z"),
    ]);
    expect(m.counts[1]).toBe(2); // 31 Jan 19:00 UTC is 1 Feb in India
    expect(m.busiest).toBe("February");
    expect(monthly([]).busiest).toBeNull();
  });
});

describe("care points", () => {
  it("scales actions from the visit value", () => {
    expect(pointsTable(20)).toEqual({
      visit: 20,
      confirmed: 5,
      review: 10,
      feedback: 5,
      reading: 2,
      diary: 2,
      activity: 2,
      vaccine: 10,
      programme: 30,
      quiz: 5,
      challenge: 20,
      birthday: 10,
      event: 10,
      homeplan: 5,
      planDone: 20,
      checkin: 5,
      quit1: 5,
      quit7: 10,
      quit30: 20,
      quit90: 40,
      breatheWeek: 5,
      breatheCheck: 5,
      mindWeek: 5,
      mindCheck: 5,
      sugarWeek: 5,
      sugarA1c: 10,
      jointWeek: 5,
      jointDiary: 5,
    });
    expect(pointsTable(1).reading).toBe(1);
  });
  it("lets readings earn on at most N days a month", () => {
    const days = Array.from(
      { length: 15 },
      (_, i) => `2026-03-${String(i + 1).padStart(2, "0")}`,
    ).concat(["2026-04-01", "2026-03-01"]);
    const out = earningReadingDays(days, 10);
    expect(out.filter((d) => d.startsWith("2026-03"))).toHaveLength(10);
    expect(out).toContain("2026-04-01");
  });
});

describe("earning caps", () => {
  it("counts days already earned toward the month's cap", () => {
    const earned = Array.from({ length: 10 }, (_, i) => `2026-03-${String(i + 11).padStart(2, "0")}`);
    expect(earningReadingDays(["2026-03-01", "2026-03-02"], 10, earned)).toEqual([]);
    expect(earningReadingDays(["2026-03-01", "2026-04-02"], 10, earned)).toEqual(["2026-04-02"]);
  });
  it("vaccines earn only when logged soon after, at most per year", () => {
    const d = (s: string) => new Date(`${s}T00:00:00Z`);
    const doses = [
      { id: "late", givenOn: d("2026-01-05"), loggedAt: d("2026-03-01") },
      ...Array.from({ length: 8 }, (_, i) => ({ id: `v${i}`, givenOn: d("2026-05-01"), loggedAt: d("2026-05-03") })),
    ];
    const out = earningVaccines(doses, [], 6);
    expect(out.map((x) => x.id)).not.toContain("late");
    expect(out).toHaveLength(6);
    expect(earningVaccines(doses, [{ refId: "v0", at: d("2026-05-03") }], 6)).toHaveLength(5);
  });
  it("calendar-day bounds keep 31 December in its own year", () => {
    const r = yearDayRange(2026);
    const dec31 = new Date("2026-12-31T00:00:00Z");
    expect(dec31 >= r.gte && dec31 < r.lt).toBe(true);
  });
});
