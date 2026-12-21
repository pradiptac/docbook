import { describe, expect, it } from "vitest";
import { weeklyHoursProblems } from "./service";

describe("weeklyHoursProblems", () => {
  it("accepts a split day", () => {
    expect(weeklyHoursProblems([{ day: 1, start: "09:00", end: "13:00" }, { day: 1, start: "17:00", end: "20:30" }])).toEqual([]);
  });
  it("flags reversed and overlapping ranges", () => {
    expect(weeklyHoursProblems([{ day: 2, start: "13:00", end: "09:00" }])[0]).toMatch(/end after/);
    expect(weeklyHoursProblems([{ day: 3, start: "09:00", end: "13:00" }, { day: 3, start: "12:00", end: "14:00" }])[0]).toMatch(/overlap/);
    expect(weeklyHoursProblems([{ day: 0, start: "9:00", end: "24:00" }])[0]).toMatch(/09:30/);
  });
});
