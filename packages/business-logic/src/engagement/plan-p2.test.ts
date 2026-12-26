import { describe, expect, it } from "vitest";
import { MIND_CAMP_TEMPLATE, mindState } from "./mind-care";
import { EVENT_TOPICS } from "./health-events";

const T = "2027-01-10";
const d = (
  day: string,
  mood: number,
  sleepMinutes: number | null = null,
  rested: string | null = null,
) => ({
  day,
  mood,
  tags: [],
  bedtime: null,
  sleepMinutes,
  rested,
});
const c = (day: string, phqScore: number, gadScore: number) => ({
  day,
  phqScore,
  gadScore,
});

describe("Plan P2: Calm mind for doctors and clinics", () => {
  it("puts a high recent check first, then a rising score", () => {
    expect(mindState([d(T, 4)], [c("2027-01-01", 3, 0)], T)).toBe("check_high");
    expect(mindState([d(T, 4)], [c("2026-12-01", 3, 0)], T)).toBe("steady");
    expect(
      mindState([d(T, 4)], [c("2027-01-05", 1, 1), c("2026-12-20", 0, 0)], T),
    ).toBe("rising");
    expect(
      mindState([d(T, 4)], [c("2027-01-05", 1, 0), c("2026-12-20", 0, 0)], T),
    ).toBe("steady");
  });

  it("flags a run of low days or a very low day, then poor sleep, then no notes", () => {
    expect(
      mindState([d(T, 2), d("2027-01-08", 2), d("2027-01-06", 2)], [], T),
    ).toBe("low_run");
    expect(mindState([d("2027-01-07", 1), d(T, 4)], [], T)).toBe("low_run");
    expect(
      mindState(
        [d(T, 3, 300), d("2027-01-09", 3, 320), d("2027-01-08", 3, 340)],
        [],
        T,
      ),
    ).toBe("poor_sleep");
    expect(
      mindState(
        [d(T, 3, 480), d("2027-01-09", 3, 480), d("2027-01-08", 3, 480)],
        [],
        T,
      ),
    ).toBe("steady");
    expect(mindState([d("2027-01-01", 4)], [], T)).toBe("quiet");
  });

  it("has a wellbeing camp on the mind and sleep topic", () => {
    expect(MIND_CAMP_TEMPLATE.topic).toBe("mind");
    expect(EVENT_TOPICS).toContain(MIND_CAMP_TEMPLATE.topic);
  });
});
