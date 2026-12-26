import { describe, expect, it } from "vitest";
import {
  CHECKIN_DUE_CHOICES,
  checkinState,
  checkinStreak,
  clockLabel,
  goodCheckinWeeks,
  readCheckin,
  checkinWeekStart,
} from "./daily-checkin";
import { exAddDays } from "./exercises";

const run = (from: string, n: number, skip: number[] = []) =>
  Array.from({ length: n }, (_, i) => exAddDays(from, i)).filter(
    (_, i) => !skip.includes(i),
  );

describe("Plan M1: daily check-in", () => {
  it("labels times in plain 12-hour clock", () => {
    expect(clockLabel(600)).toBe("10:00 am");
    expect(clockLabel(390)).toBe("6:30 am");
    expect(clockLabel(720)).toBe("12:00 pm");
    expect(clockLabel(630)).toBe("10:30 am");
    expect(CHECKIN_DUE_CHOICES[0]).toBe(360);
    expect(CHECKIN_DUE_CHOICES.at(-1)).toBe(720);
  });

  it("moves from waiting to due to late, and stops once checked in", () => {
    const s = { active: true, dueMinute: 600 };
    expect(checkinState(s, false, 540)).toBe("waiting");
    expect(checkinState(s, false, 600)).toBe("due");
    expect(checkinState(s, false, 629)).toBe("due");
    expect(checkinState(s, false, 630)).toBe("late");
    expect(checkinState(s, true, 700)).toBe("done");
    expect(checkinState({ active: false, dueMinute: 600 }, false, 700)).toBe(
      "off",
    );
    expect(checkinState(null, false, 700)).toBe("off");
  });

  it("counts a streak through yesterday while today is still open", () => {
    const today = "2026-12-20";
    const days = run("2026-12-15", 5); // 15th to 19th
    expect(checkinStreak(days, today)).toBe(5);
    expect(checkinStreak([...days, today], today)).toBe(6);
    expect(checkinStreak(run("2026-12-15", 5, [3]), today)).toBe(1); // gap on the 18th
    expect(checkinStreak([], today)).toBe(0);
  });

  it("finds Monday-to-Sunday weeks with six or more check-ins, once they are over", () => {
    expect(checkinWeekStart("2026-12-20")).toBe("2026-12-14"); // Sunday → Monday before
    expect(checkinWeekStart("2026-12-14")).toBe("2026-12-14");
    const days = [
      ...run("2026-12-07", 7, [2]), // 6 of 7
      ...run("2026-12-14", 7, [1, 4]), // 5 of 7
      ...run("2026-12-21", 7), // this week, not over
    ];
    expect(goodCheckinWeeks(days, "2026-12-24")).toEqual(["2026-12-07"]);
    expect(goodCheckinWeeks(days, "2026-12-28")).toEqual([
      "2026-12-07",
      "2026-12-21",
    ]);
  });

  it("keeps feelings and a note only when not feeling well", () => {
    expect(
      readCheckin({ status: "ok", feelings: ["dizzy"], note: "x" }),
    ).toEqual({
      status: "ok",
      feelings: [],
      note: null,
    });
    expect(
      readCheckin({
        status: "unwell",
        feelings: ["dizzy", "bogus", "dizzy", "chest"],
        note: "  since morning ",
      }),
    ).toEqual({
      status: "unwell",
      feelings: ["dizzy", "chest"],
      note: "since morning",
    });
    expect(readCheckin({}).status).toBe("ok");
  });
});
