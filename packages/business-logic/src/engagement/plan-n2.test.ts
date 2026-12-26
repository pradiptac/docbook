import { describe, expect, it } from "vitest";
import {
  dependenceLevel,
  dependenceScore,
  quitAt,
  quitState,
} from "./quit-care";
import { EVENT_TOPICS } from "./health-events";

const plan = (quitDate: string, status = "active") => ({ quitDate, status });

describe("Plan N2: quit support for doctors and clinics", () => {
  it("scores the six dependence questions and bands them", () => {
    expect(
      dependenceScore({
        first: 0,
        hard: 0,
        hate: 0,
        many: 3,
        morning: 0,
        ill: 0,
      }),
    ).toBe(10);
    expect(
      dependenceScore({
        first: 3,
        hard: 1,
        hate: 1,
        many: 0,
        morning: 1,
        ill: 1,
      }),
    ).toBe(0);
    expect(dependenceScore({ first: 1, hard: 0 })).toBeNull();
    expect(
      dependenceScore({
        first: 9,
        hard: 0,
        hate: 0,
        many: 0,
        morning: 0,
        ill: 0,
      }),
    ).toBeNull();
    expect([0, 3, 5, 7, 9].map(dependenceLevel)).toEqual([
      "veryLow",
      "low",
      "medium",
      "high",
      "veryHigh",
    ]);
  });

  it("works out where each person stands", () => {
    const today = "2027-03-20";
    expect(quitState(plan("2027-03-25"), [], today)).toBe("notStarted");
    expect(quitState(plan("2027-03-01", "ended"), [], today)).toBe("ended");
    expect(
      quitState(
        plan("2027-03-01"),
        [{ day: "2027-03-19", status: "used" }],
        today,
      ),
    ).toBe("using");
    expect(
      quitState(
        plan("2027-03-01"),
        [
          { day: "2027-03-17", status: "slip" },
          { day: "2027-03-19", status: "free" },
        ],
        today,
      ),
    ).toBe("slipping");
    expect(
      quitState(
        plan("2027-03-01"),
        [{ day: "2027-03-12", status: "free" }],
        today,
      ),
    ).toBe("quiet");
    expect(
      quitState(
        plan("2027-03-01"),
        [{ day: "2027-03-18", status: "free" }],
        today,
      ),
    ).toBe("onTrack");
  });

  it("counts quit at 30 and 90 days on the last 7 days", () => {
    const today = "2027-06-30";
    expect(quitAt(plan("2027-06-10"), [], today, 30).eligible).toBe(false);
    expect(quitAt(plan("2027-05-01"), [], today, 30)).toEqual({
      eligible: true,
      quit: true,
    });
    expect(
      quitAt(
        plan("2027-05-01"),
        [{ day: "2027-06-27", status: "slip" }],
        today,
        30,
      ).quit,
    ).toBe(false);
    expect(
      quitAt(
        plan("2027-05-01"),
        [{ day: "2027-06-10", status: "slip" }],
        today,
        30,
      ).quit,
    ).toBe(true);
    expect(quitAt(plan("2027-03-01", "ended"), [], today, 90)).toEqual({
      eligible: true,
      quit: false,
    });
  });

  it("offers a quit tobacco topic for camps", () => {
    expect(EVENT_TOPICS).toContain("tobacco");
  });
});
