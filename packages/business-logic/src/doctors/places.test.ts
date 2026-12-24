import { describe, expect, it } from "vitest";
import { summarizeWeeklyHours } from "./places";

describe("summarizeWeeklyHours", () => {
  it("joins consecutive days and shows a shared time", () => {
    const week = [1, 2, 3, 4, 5].map((day) => ({
      day,
      start: "09:00",
      end: "13:00",
    }));
    expect(summarizeWeeklyHours(week)).toBe("Mon–Fri · 09:00–13:00");
  });
  it("lists separate days without a time when times differ", () => {
    expect(
      summarizeWeeklyHours([
        { day: 1, start: "10:00", end: "12:00" },
        { day: 3, start: "17:00", end: "20:00" },
        { day: 0, start: "10:00", end: "12:00" },
      ]),
    ).toBe("Mon, Wed, Sun");
  });
  it("returns null without hours", () => {
    expect(summarizeWeeklyHours(null)).toBeNull();
    expect(summarizeWeeklyHours([])).toBeNull();
  });
});
