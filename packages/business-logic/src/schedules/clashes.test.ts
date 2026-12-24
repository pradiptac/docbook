import { describe, expect, it } from "vitest";
import { clashMessage, overlappingSlots } from "./clashes";

const clinic = {
  place: "Care Clinic, Indiranagar",
  slots: [{ day: 1, start: "10:00", end: "13:00" }],
};

describe("overlappingSlots", () => {
  it("finds hours on the same day that overlap another place", () => {
    const c = overlappingSlots(
      [{ day: 1, start: "12:00", end: "14:00" }],
      [clinic],
    );
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({
      day: 1,
      place: "Care Clinic, Indiranagar",
      otherStart: "10:00",
      otherEnd: "13:00",
    });
  });

  it("allows back-to-back hours and other days", () => {
    expect(
      overlappingSlots([{ day: 1, start: "13:00", end: "15:00" }], [clinic]),
    ).toEqual([]);
    expect(
      overlappingSlots([{ day: 1, start: "08:00", end: "10:00" }], [clinic]),
    ).toEqual([]);
    expect(
      overlappingSlots([{ day: 2, start: "10:00", end: "13:00" }], [clinic]),
    ).toEqual([]);
  });

  it("writes a plain warning naming the place, day and times", () => {
    const c = overlappingSlots(
      [
        { day: 1, start: "09:00", end: "11:00" },
        { day: 1, start: "12:00", end: "12:30" },
      ],
      [clinic],
    );
    expect(clashMessage(c, "Dr Rao")).toBe(
      "Dr Rao already works at Care Clinic, Indiranagar on Monday 10:00–13:00, which overlaps 09:00–11:00 (1 more overlap). A doctor can't be in two places at once: choose other times.",
    );
  });
});
