import { describe, expect, it } from "vitest";
import {
  MIND_GROUNDING,
  MIND_SLEEP_TIPS,
  hhmm,
  mindCheckLevel,
  mindHelpReason,
  mindWeek,
  sleepMinutes,
} from "./mind";

const T = "2027-01-10";
const d = (
  day: string,
  mood: number,
  extra: Partial<{
    bedtime: string;
    sleepMinutes: number;
    rested: string;
  }> = {},
) => ({
  day,
  mood,
  bedtime: extra.bedtime ?? null,
  sleepMinutes: extra.sleepMinutes ?? null,
  rested: extra.rested ?? null,
});

describe("Plan P1: Calm mind", () => {
  it("reads times and counts sleep across midnight", () => {
    expect(hhmm("22:30")).toBe(1350);
    expect(hhmm("7:30")).toBeNull();
    expect(hhmm("24:00")).toBeNull();
    expect(sleepMinutes(hhmm("23:00")!, hhmm("06:30")!)).toBe(450);
    expect(sleepMinutes(hhmm("01:00")!, hhmm("08:00")!)).toBe(420);
  });

  it("scores the two-week check with a cut-off of 3", () => {
    expect(mindCheckLevel(2, 2)).toBe("fine");
    expect(mindCheckLevel(3, 0)).toBe("mood");
    expect(mindCheckLevel(0, 4)).toBe("worry");
    expect(mindCheckLevel(6, 3)).toBe("both");
  });

  it("sums the week: mood, low days, sleep and regular bedtimes across midnight", () => {
    const w = mindWeek(
      [
        d("2027-01-10", 4, {
          bedtime: "23:30",
          sleepMinutes: 420,
          rested: "fresh",
        }),
        d("2027-01-09", 2, {
          bedtime: "00:15",
          sleepMinutes: 360,
          rested: "tired",
        }),
        d("2027-01-08", 3, { bedtime: "23:00", sleepMinutes: 480 }),
        d("2027-01-02", 1),
      ],
      T,
    );
    expect(w).toMatchObject({
      logged: 3,
      avgMood: 3,
      lowDays: 1,
      goodDays: 1,
      nights: 3,
      sleepAvg: 420,
      tiredDays: 1,
      bedSpread: 75,
      regular: false,
    });
    expect(mindWeek([], T)).toMatchObject({
      logged: 0,
      avgMood: null,
      sleepAvg: null,
      regular: null,
    });
  });

  it("shows help on a very low day, three low days in a row or a high check", () => {
    expect(mindHelpReason([d(T, 1)], null, T)).toBe("veryLow");
    expect(
      mindHelpReason(
        [d(T, 2), d("2027-01-09", 2), d("2027-01-08", 1)],
        null,
        T,
      ),
    ).toBe("lowRun");
    expect(
      mindHelpReason(
        [d("2027-01-09", 2), d("2027-01-08", 2), d("2027-01-07", 2)],
        null,
        T,
      ),
    ).toBe("lowRun");
    expect(
      mindHelpReason(
        [d(T, 2), d("2027-01-09", 3), d("2027-01-08", 1)],
        null,
        T,
      ),
    ).toBeNull();
    expect(
      mindHelpReason(
        [d(T, 4)],
        { day: "2027-01-01", phqScore: 4, gadScore: 0 },
        T,
      ),
    ).toBe("check");
    expect(
      mindHelpReason(
        [d(T, 4)],
        { day: "2026-12-20", phqScore: 4, gadScore: 0 },
        T,
      ),
    ).toBeNull();
  });

  it("has calm tools in English and Hindi", () => {
    expect(MIND_GROUNDING.map((g) => g.count)).toEqual([5, 4, 3, 2, 1]);
    for (const x of [...MIND_GROUNDING, ...MIND_SLEEP_TIPS])
      expect(x.textHi.length).toBeGreaterThan(5);
  });
});
