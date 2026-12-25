import { describe, expect, it } from "vitest";
import {
  plannedDoses,
  summaryWeek,
  weekLine,
  weekNext,
  weekWin,
  type WeekStats,
} from "./your-week";

const zero: WeekStats = {
  diaryDays: 0,
  dosesTaken: 0,
  dosesPlanned: 0,
  challengeDays: 0,
  challengesFinished: 0,
  quizAnswered: false,
  tipsRead: 0,
  points: 0,
  visits: 0,
  checkupsDone: 0,
};

describe("your week", () => {
  it("picks the week: Sunday is this week, other days last week", () => {
    expect(summaryWeek("2026-12-27")).toMatchObject({
      start: "2026-12-21",
      end: "2026-12-27",
      current: true,
    });
    expect(summaryWeek("2026-12-25")).toMatchObject({
      start: "2026-12-14",
      end: "2026-12-20",
      current: false,
    });
    expect(summaryWeek("2026-12-25", "this")).toMatchObject({
      start: "2026-12-21",
      through: "2026-12-25",
    });
  });

  it("counts planned doses inside each reminder's dates", () => {
    expect(
      plannedDoses(
        [
          {
            times: ["08:00", "20:00"],
            startDate: "2026-12-01",
            endDate: null,
            active: true,
          },
          {
            times: ["09:00"],
            startDate: "2026-12-23",
            endDate: "2026-12-24",
            active: true,
          },
          {
            times: ["09:00"],
            startDate: "2026-12-01",
            endDate: "2026-12-10",
            active: true,
          },
          {
            times: ["09:00"],
            startDate: "2026-12-01",
            endDate: null,
            active: false,
          },
        ],
        "2026-12-21",
        "2026-12-27",
      ),
    ).toBe(16);
  });

  it("finds a win", () => {
    expect(weekWin({ ...zero, challengesFinished: 1 }, null)?.key).toBe(
      "challenge",
    );
    expect(
      weekWin({ ...zero, dosesPlanned: 14, dosesTaken: 14 }, null)?.key,
    ).toBe("doses");
    expect(
      weekWin({ ...zero, diaryDays: 4 }, { ...zero, diaryDays: 2 })?.text,
    ).toContain("up from 2");
    expect(weekWin(zero, null)).toBeNull();
  });

  it("suggests one next step", () => {
    expect(
      weekNext(
        { ...zero, dosesPlanned: 14, dosesTaken: 5 },
        { hasReminders: true, activeChallenges: 0, checkupsDue: 0 },
      ).key,
    ).toBe("doses");
    expect(
      weekNext(zero, {
        hasReminders: false,
        activeChallenges: 0,
        checkupsDue: 0,
      }).key,
    ).toBe("diary");
    expect(
      weekNext(
        { ...zero, diaryDays: 5 },
        { hasReminders: false, activeChallenges: 0, checkupsDue: 2 },
      ).key,
    ).toBe("challenge");
    expect(
      weekNext(
        { ...zero, diaryDays: 5 },
        { hasReminders: false, activeChallenges: 1, checkupsDue: 2 },
      ).key,
    ).toBe("checkups");
    expect(
      weekNext(
        { ...zero, diaryDays: 5, quizAnswered: true },
        { hasReminders: false, activeChallenges: 1, checkupsDue: 0 },
      ).key,
    ).toBe("keep");
  });

  it("writes the notice line", () => {
    expect(
      weekLine({
        ...zero,
        diaryDays: 1,
        dosesPlanned: 14,
        dosesTaken: 12,
        points: 7,
      }),
    ).toBe("1 diary day · 12 of 14 doses · 7 care points.");
    expect(weekLine(zero)).toBe("See how your week went.");
  });
});
