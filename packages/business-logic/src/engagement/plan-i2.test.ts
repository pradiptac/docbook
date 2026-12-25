import { describe, expect, it } from "vitest";
import {
  CHALLENGE_TEMPLATES,
  challengeName,
  challengeProgress,
  finishLine,
  longestRun,
} from "./challenges";

describe("health challenges", () => {
  it("allows one missed day a week", () => {
    expect(finishLine(7)).toBe(6);
    expect(finishLine(21)).toBe(18);
    expect(finishLine(5)).toBe(5);
    expect(finishLine(1)).toBe(1);
  });

  it("works out progress, dots and streak", () => {
    const p = challengeProgress(
      ["2026-12-20", "2026-12-21", "2026-12-23", "2026-12-24"],
      "2026-12-20",
      "2026-12-26",
      "2026-12-25",
    );
    expect(p.done).toBe(4);
    expect(p.need).toBe(6);
    expect(p.len).toBe(7);
    expect(p.finished).toBe(false);
    // Today not done yet: the streak counts back from yesterday.
    expect(p.streak).toBe(2);
    expect(p.dots.map((d) => d.state)).toEqual([
      "done",
      "done",
      "missed",
      "done",
      "done",
      "today",
      "future",
    ]);
  });

  it("marks yesterday as still open and ignores days outside the window", () => {
    const p = challengeProgress(
      ["2026-12-19", "2026-12-27"],
      "2026-12-20",
      "2026-12-26",
      "2026-12-25",
    );
    expect(p.done).toBe(0);
    expect(p.dots[4]!.state).toBe("open");
  });

  it("finishes at the finish line", () => {
    const days = [
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-06",
      "2026-12-07",
    ];
    expect(
      challengeProgress(days, "2026-12-01", "2026-12-07", "2026-12-08")
        .finished,
    ).toBe(true);
  });

  it("finds the longest run", () => {
    expect(
      longestRun([
        "2026-12-01",
        "2026-12-02",
        "2026-12-04",
        "2026-12-05",
        "2026-12-06",
      ]),
    ).toBe(3);
    expect(longestRun([])).toBe(0);
  });

  it("shortens names for rankings", () => {
    expect(challengeName("Arjun Phonecall")).toBe("Arjun P.");
    expect(challengeName("Meera")).toBe("Meera");
    expect(challengeName("  ")).toBe("Member");
  });

  it("has Hindi words for every challenge", () => {
    for (const t of CHALLENGE_TEMPLATES) {
      expect(t.titleHi.length).toBeGreaterThan(0);
      expect(t.actionHi.length).toBeGreaterThan(0);
      expect(t.days).toEqual([7, 21]);
    }
  });
});
