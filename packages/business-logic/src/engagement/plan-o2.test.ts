import { describe, expect, it } from "vitest";
import {
  BREATHE_CAMP_TEMPLATE,
  BREATHE_CALL_OUTCOMES,
  breatheReviewDue,
  breatheState,
} from "./breathe-care";
import { EVENT_TOPICS } from "./health-events";

const TODAY = "2027-03-15";
const plan = (status = "active", createdDay = "2027-01-01") => ({
  status,
  createdDay,
});
const day = (d: string, zone: string, relieverPuffs = 0) => ({
  day: d,
  zone,
  relieverPuffs,
  nightWaking: false,
});

describe("Plan O2: breathing care for doctors and clinics", () => {
  it("puts a red day this week first, then poor control", () => {
    expect(
      breatheState(
        plan(),
        [day("2027-03-14", "red", 6)],
        { score: 4, day: "2027-03-01" },
        TODAY,
      ),
    ).toBe("red");
    // A red day more than 7 days ago no longer counts.
    expect(
      breatheState(
        plan(),
        [day("2027-03-01", "red"), day("2027-03-14", "green")],
        null,
        TODAY,
      ),
    ).toBe("steady");
    expect(
      breatheState(
        plan(),
        [day("2027-03-14", "green")],
        { score: 3, day: "2027-03-01" },
        TODAY,
      ),
    ).toBe("poor");
    // A poor check older than 60 days doesn't count.
    expect(
      breatheState(
        plan(),
        [day("2027-03-14", "green")],
        { score: 4, day: "2026-12-01" },
        TODAY,
      ),
    ).toBe("steady");
  });

  it("flags reliever use, amber days and silence", () => {
    expect(
      breatheState(
        plan(),
        [
          day("2027-03-15", "green", 2),
          day("2027-03-13", "green", 2),
          day("2027-03-11", "green", 1),
        ],
        { score: 1, day: "2027-03-01" },
        TODAY,
      ),
    ).toBe("reliever");
    expect(
      breatheState(
        plan(),
        [day("2027-03-15", "amber"), day("2027-03-12", "amber")],
        null,
        TODAY,
      ),
    ).toBe("amber");
    expect(
      breatheState(plan(), [day("2027-03-08", "green")], null, TODAY),
    ).toBe("quiet");
    expect(breatheState(plan("active", "2027-03-12"), [], null, TODAY)).toBe(
      "steady",
    );
    expect(breatheState(plan("ended"), [], null, TODAY)).toBe("ended");
  });

  it("asks for a review six months after a plan was made or reviewed", () => {
    const made = new Date("2026-09-01T06:00:00Z");
    expect(
      breatheReviewDue({ reviewedDay: null, createdAt: made }, TODAY),
    ).toBe(true);
    expect(
      breatheReviewDue({ reviewedDay: "2027-01-10", createdAt: made }, TODAY),
    ).toBe(false);
  });

  it("adds a breathing camp topic and template", () => {
    expect(EVENT_TOPICS).toContain("breathing");
    expect(BREATHE_CAMP_TEMPLATE.topic).toBe("breathing");
    expect(BREATHE_CALL_OUTCOMES).toContain("visit");
  });
});
