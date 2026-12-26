import { describe, expect, it } from "vitest";
import {
  certificateEnd,
  earnsCertificate,
  effectiveEnd,
  goodWeeks,
  missedRun,
  weekNeed,
} from "./home-plans";
import { weekLine } from "./your-week";
import { exAddDays } from "./exercises";

const START = "2026-12-01";
const days = (from: string, n: number, skip: number[] = []) =>
  Array.from({ length: n }, (_, i) => exAddDays(from, i)).filter(
    (_, i) => !skip.includes(i),
  );
const plan = (
  over: Partial<{ status: string; updatedAt: Date; weeks: number }> = {},
) => ({
  startsOn: START,
  weeks: 2,
  status: "active",
  updatedAt: new Date("2026-12-01T05:00:00Z"),
  ...over,
});

describe("Plan L3: home plan follow-through", () => {
  it("ends a plan early when it is stopped or marked complete", () => {
    expect(effectiveEnd(plan())).toBe("2026-12-14");
    const done = plan({
      status: "done",
      updatedAt: new Date("2026-12-09T08:00:00Z"),
    });
    expect(effectiveEnd(done)).toBe("2026-12-09");
    expect(certificateEnd(done)).toBe("2026-12-09");
    // A stopped plan keeps its planned end for the certificate (it never earns one).
    expect(
      certificateEnd(plan({ status: "stopped", updatedAt: done.updatedAt })),
    ).toBe("2026-12-14");
  });

  it("gives a certificate only for finished plans with half the days logged", () => {
    const logged = days(START, 14, [1, 3, 5, 7, 9, 11]); // 8 of 14
    expect(earnsCertificate(plan(), logged, "2026-12-14")).toBe(false); // not over yet
    expect(earnsCertificate(plan(), logged, "2026-12-15")).toBe(true);
    expect(earnsCertificate(plan(), logged.slice(0, 6), "2026-12-15")).toBe(
      false,
    );
    expect(
      earnsCertificate(plan({ status: "stopped" }), logged, "2026-12-15"),
    ).toBe(false);
    // Marked complete on day 8 with 5 of 8 days logged.
    const done = plan({
      status: "done",
      updatedAt: new Date("2026-12-08T08:00:00Z"),
    });
    expect(earnsCertificate(done, days(START, 5), "2026-12-08")).toBe(true);
    // Too short to count (under a week).
    const early = plan({
      status: "done",
      updatedAt: new Date("2026-12-03T08:00:00Z"),
    });
    expect(earnsCertificate(early, days(START, 3), "2026-12-03")).toBe(false);
  });

  it("counts good weeks once they reach the days needed", () => {
    expect(weekNeed({ kind: "exercise", daysPerWeek: 3 })).toBe(3);
    expect(weekNeed({ kind: "exercise", daysPerWeek: 7 })).toBe(5);
    expect(weekNeed({ kind: "diet", daysPerWeek: 7 })).toBe(5);
    const p = {
      startsOn: START,
      weeks: 2,
      kind: "diet" as const,
      daysPerWeek: 7,
    };
    const logged = [...days(START, 6), ...days("2026-12-08", 4)];
    expect(goodWeeks(p, logged, "2026-12-14")).toEqual([
      { index: 1, day: "2026-12-05" },
    ]);
    // Not counted before the fifth day is logged.
    expect(goodWeeks(p, logged, "2026-12-04")).toEqual([]);
    const ex = { ...p, kind: "exercise" as const, daysPerWeek: 3 };
    expect(goodWeeks(ex, logged, "2026-12-14").map((w) => w.index)).toEqual([
      1, 2,
    ]);
  });

  it("finds two quiet days in a row before today", () => {
    expect(missedRun(START, [], START)).toBe(0);
    expect(missedRun(START, [], "2026-12-03")).toBe(2);
    expect(missedRun(START, ["2026-12-01", "2026-12-02"], "2026-12-03")).toBe(
      0,
    );
    expect(missedRun(START, ["2026-12-01"], "2026-12-04")).toBe(2);
    expect(missedRun(START, ["2026-12-01", "2026-12-04"], "2026-12-04")).toBe(
      2,
    );
  });

  it("adds home plan days to the Sunday line", () => {
    const zero = {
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
    expect(weekLine(zero)).toBe("See how your week went.");
    expect(
      weekLine({ ...zero, points: 5 }, [
        { logged: 4, days: 7 },
        { logged: 1, days: 2 },
      ]),
    ).toBe("5 home plan days · 5 care points.");
    expect(weekLine(zero, [{ logged: 1, days: 1 }])).toBe("1 home plan day.");
  });
});
