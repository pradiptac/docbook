import { describe, expect, it } from "vitest";
import {
  JOINT_CAMP_TEMPLATE,
  jointReviewDue,
  jointRising,
  jointState,
  readReviewDay,
  type JcDay,
} from "./joint-care";
import { exAddDays } from "./exercises";
import { EVENT_TOPICS } from "./health-events";

const T = "2027-01-20";
const day = (
  back: number,
  pain: number | null,
  extra: Partial<JcDay> = {},
): JcDay => ({
  day: exAddDays(T, -back),
  pain,
  exercised: true,
  flare: false,
  warnings: [],
  ...extra,
});
const plan = (createdDay = "2026-12-01", status = "active") => ({
  status,
  createdDay,
});
const steadyWeek = [day(0, 3), day(1, 3), day(2, 4), day(3, 3)];

describe("Plan R2: Easy joints for doctors and clinics", () => {
  it("picks states in priority order", () => {
    const rising = [
      ...[0, 1, 2].map((b) => day(b, 8)),
      ...[7, 8, 9].map((b) => day(b, 3)),
    ];
    // A warning sign beats pain going up.
    expect(
      jointState(plan(), [...rising, day(10, 4, { warnings: ["fever"] })], T),
    ).toBe("warning");
    expect(jointState(plan(), rising, T)).toBe("rising");
    // Pain going up beats few exercise days.
    expect(
      jointState(
        plan(),
        rising.map((d) => ({ ...d, exercised: false })),
        T,
      ),
    ).toBe("rising");
    expect(
      jointState(
        plan(),
        steadyWeek.map((d) => ({ ...d, exercised: false })),
        T,
      ),
    ).toBe("no_exercise");
    expect(jointState(plan(), [day(9, 3)], T)).toBe("quiet");
    expect(jointState(plan(), steadyWeek, T)).toBe("steady");
    expect(jointState(plan(exAddDays(T, -1)), [day(0, 5)], T)).toBe("new");
    expect(jointState(plan(exAddDays(T, -5)), [], T)).toBe("new");
    expect(
      jointState(
        plan("2026-12-01", "stopped"),
        [day(0, 9, { warnings: ["hot"] })],
        T,
      ),
    ).toBe("ended");
  });

  it("forgets warning signs older than 2 weeks", () => {
    expect(
      jointState(plan(), [...steadyWeek, day(14, 4, { warnings: ["hot"] })], T),
    ).toBe("steady");
    expect(
      jointState(plan(), [...steadyWeek, day(13, 4, { warnings: ["hot"] })], T),
    ).toBe("warning");
  });

  it("sees pain going up from the weekly average or a run of hard days", () => {
    // Up by exactly 2 points.
    expect(jointRising([day(0, 5), day(1, 5), day(8, 3), day(9, 3)], T)).toBe(
      true,
    );
    // Up by 1.5: not yet.
    expect(jointRising([day(0, 5), day(1, 4), day(8, 3), day(9, 3)], T)).toBe(
      false,
    );
    // 3 of the last 4 noted days at 7 or more, with no week before.
    expect(jointRising([day(0, 7), day(2, 8), day(3, 4), day(4, 9)], T)).toBe(
      true,
    );
    // A hard run older than 2 weeks does not count.
    expect(
      jointRising([day(15, 8), day(16, 8), day(17, 8), day(18, 8)], T),
    ).toBe(false);
  });

  it("makes a review due on or before today", () => {
    expect(jointReviewDue(null, T)).toBe(false);
    expect(jointReviewDue(T, T)).toBe(true);
    expect(jointReviewDue(exAddDays(T, -3), T)).toBe(true);
    expect(jointReviewDue(exAddDays(T, 1), T)).toBe(false);
  });

  it("only takes review dates after today and within 6 months", () => {
    expect(readReviewDay(null, T)).toBe(null);
    expect(readReviewDay("", T)).toBe(null);
    expect(readReviewDay(exAddDays(T, 14), T)).toBe(exAddDays(T, 14));
    expect(readReviewDay(exAddDays(T, 180), T)).toBe(exAddDays(T, 180));
    expect(() => readReviewDay(T, T)).toThrow(/after today/);
    expect(() => readReviewDay(exAddDays(T, 181), T)).toThrow(/6 months/);
    expect(() => readReviewDay("2027-02-30", T)).toThrow(/review date/);
  });

  it("has a joint camp on an existing topic", () => {
    expect(JOINT_CAMP_TEMPLATE.topic).toBe("bones");
    expect(EVENT_TOPICS).toContain(JOINT_CAMP_TEMPLATE.topic);
  });
});
