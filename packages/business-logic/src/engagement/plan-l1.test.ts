import { describe, expect, it } from "vitest";
import {
  dayLabel,
  dayState,
  daysBetween,
  doseLabel,
  exAddDays,
  exIstDay,
  painAlert,
  planEnd,
  planProgress,
} from "./exercises";
import {
  EXERCISES,
  EXERCISE_TEMPLATES,
  exerciseByKey,
} from "./exercise-library";

const log = (
  day: string,
  done: string[],
  pain: number | null = null,
  hurt = false,
) => ({
  day,
  done,
  pain,
  hurt,
});

describe("exercise dates", () => {
  it("uses the India-time calendar day", () => {
    // 25/12/2026 19:00 UTC is 26/12/2026 00:30 IST
    expect(exIstDay(new Date("2026-12-25T19:00:00Z"))).toBe("2026-12-26");
    expect(exIstDay(new Date("2026-12-25T18:00:00Z"))).toBe("2026-12-25");
  });
  it("adds days across months and shows dd/mm/yyyy", () => {
    expect(exAddDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(daysBetween("2026-12-30", "2027-01-02")).toBe(3);
    expect(dayLabel("2027-01-02")).toBe("02/01/2027");
    expect(planEnd("2026-12-26", 2)).toBe("2027-01-08");
  });
});

describe("exercise doses", () => {
  it("describes a dose in English and Hindi", () => {
    expect(doseLabel({ reps: 10, sets: 2, holdSec: 5, perDay: 2 })).toBe(
      "10 × 2 sets, hold 5 s, twice a day",
    );
    expect(doseLabel({ reps: 8, sets: 1, holdSec: 0, perDay: 1 })).toBe(
      "8 times, once a day",
    );
    expect(doseLabel({ reps: 10, sets: 2, holdSec: 5, perDay: 3 }, "hi")).toBe(
      "10 बार, 2 सेट, 5 सेकंड रोकें, दिन में 3 बार",
    );
  });
});

describe("exercise progress", () => {
  it("counts full and partly done days", () => {
    expect(dayState(undefined, 3)).toBe("none");
    expect(dayState(log("2026-12-26", ["a"]), 3)).toBe("partly");
    expect(dayState(log("2026-12-26", ["a", "b", "c"]), 3)).toBe("full");
  });
  it("works out the week and target so far", () => {
    const plan = {
      startsOn: "2026-12-20",
      weeks: 4,
      daysPerWeek: 5,
      itemCount: 2,
    };
    const logs = [
      log("2026-12-20", ["a", "b"], 6),
      log("2026-12-21", ["a"], 5),
      log("2026-12-27", ["a", "b"], 4),
      log("2026-12-28", ["a", "b"], 3),
    ];
    const p = planProgress(plan, logs, "2026-12-28");
    expect(p.elapsed).toBe(9);
    expect(p.target).toBe(6);
    expect(p.full).toBe(3);
    expect(p.partly).toBe(1);
    expect(p.week).toEqual({ index: 2, of: 4, done: 2, target: 5 });
    expect(p.firstPain).toBe(6);
    expect(p.lastPain).toBe(3);
  });
  it("shows nothing elapsed before the start", () => {
    const p = planProgress(
      { startsOn: "2027-01-05", weeks: 2, daysPerWeek: 7, itemCount: 1 },
      [],
      "2027-01-01",
    );
    expect(p.elapsed).toBe(0);
    expect(p.target).toBe(0);
    expect(p.week.index).toBe(1);
  });
});

describe("pain alerts", () => {
  const earlier = [
    log("2026-12-20", [], 2),
    log("2026-12-21", [], 3),
    log("2026-12-22", [], 2),
  ];
  it("flags high pain, a rise of 3 and a hurt exercise", () => {
    expect(painAlert(log("2026-12-26", [], 7), [])).toBe("high");
    expect(painAlert(log("2026-12-26", [], 6), earlier)).toBe("rising");
    expect(painAlert(log("2026-12-26", [], 4), earlier)).toBeNull();
    expect(painAlert(log("2026-12-26", [], 1, true), earlier)).toBe("hurt");
    expect(painAlert(log("2026-12-26", [], null), earlier)).toBeNull();
  });
});

describe("exercise library", () => {
  it("has steps in both languages and templates that point at real exercises", () => {
    for (const e of EXERCISES) {
      expect(e.steps.length, e.key).toBeGreaterThan(0);
      expect(e.stepsHi.length, e.key).toBe(e.steps.length);
      expect(e.titleHi, e.key).toBeTruthy();
    }
    expect(new Set(EXERCISES.map((e) => e.key)).size).toBe(EXERCISES.length);
    for (const t of EXERCISE_TEMPLATES)
      for (const it of t.items)
        expect(exerciseByKey(it.key), `${t.key}/${it.key}`).toBeTruthy();
  });
});
