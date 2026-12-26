import { describe, expect, it } from "vitest";
import {
  jointDaysWord,
  jointDiaryWeeks,
  jointExerciseWeeks,
  jointFactsOf,
  jointSummaryLine,
  type JointFacts,
} from "./joint-rewards";

const facts = (o: Partial<JointFacts> = {}): JointFacts => ({
  daysNoted: 12,
  exerciseDays: 9,
  flareDays: 2,
  avgPain: 4.2,
  easyDays: 7,
  someDays: 2,
  hardDays: 3,
  warningDays: 0,
  ...o,
});

describe("Plan R3: Easy joints rewards and family", () => {
  // 2027-01-04 is a Monday.
  it("rewards a finished week with the exercises ticked on 4 days", () => {
    const four = ["2027-01-04", "2027-01-06", "2027-01-08", "2027-01-10"];
    expect(jointExerciseWeeks(four, "2027-01-11")).toEqual(["2027-01-04"]);
    // The week has not ended yet.
    expect(jointExerciseWeeks(four, "2027-01-10")).toEqual([]);
    expect(jointExerciseWeeks(four.slice(0, 3), "2027-01-11")).toEqual([]);
    // Days in two different weeks do not add up.
    expect(
      jointExerciseWeeks(
        ["2027-01-09", "2027-01-10", "2027-01-11", "2027-01-12"],
        "2027-01-20",
      ),
    ).toEqual([]);
  });

  it("rewards a finished week with pain noted on 5 days", () => {
    const five = [
      "2027-01-04",
      "2027-01-05",
      "2027-01-06",
      "2027-01-08",
      "2027-01-10",
      "2027-01-10",
    ];
    expect(jointDiaryWeeks(five, "2027-01-11")).toEqual(["2027-01-04"]);
    expect(jointDiaryWeeks(five.slice(0, 4), "2027-01-11")).toEqual([]);
    expect(
      jointDiaryWeeks(
        [
          ...five,
          "2027-01-11",
          "2027-01-12",
          "2027-01-13",
          "2027-01-14",
          "2027-01-15",
        ],
        "2027-01-18",
      ),
    ).toEqual(["2027-01-04", "2027-01-11"]);
  });

  it("works out the facts from the days", () => {
    const f = jointFactsOf([
      { pain: 2, exercised: true, flare: false, warnings: [] },
      { pain: 5, exercised: false, flare: false, warnings: ["night"] },
      { pain: 8, exercised: true, flare: true, warnings: [] },
      { pain: null, exercised: true, flare: false, warnings: [] },
    ]);
    expect(f).toEqual({
      daysNoted: 3,
      exerciseDays: 3,
      flareDays: 1,
      avgPain: 5,
      easyDays: 1,
      someDays: 1,
      hardDays: 1,
      warningDays: 1,
    });
  });

  it("describes the days in words", () => {
    expect(jointDaysWord(facts())).toBe("mostly easy days");
    expect(jointDaysWord(facts({ easyDays: 4, hardDays: 5 }))).toBe(
      "several hard days",
    );
    expect(jointDaysWord(facts({ easyDays: 4, hardDays: 1 }))).toBe(
      "some pain on most days",
    );
    expect(jointDaysWord(facts({ daysNoted: 0 }))).toBeNull();
  });

  it("tells family the days without pain numbers, and the numbers only when shared", () => {
    const plain = jointSummaryLine(facts(), false)!;
    expect(plain).toBe(
      "Noted joint pain on 12 days and did the exercises on 9 days: mostly easy days.",
    );
    expect(plain).not.toMatch(/of 10|4\.2|hard day|flare/);
    // The only numbers are the counts of days.
    expect(plain.match(/\d+/g)).toEqual(["12", "9"]);
    expect(jointSummaryLine(facts(), true)).toBe(
      "Noted joint pain on 12 days and did the exercises on 9 days: mostly easy days; average pain 4.2 of 10, 3 hard days, 2 flare days.",
    );
    expect(
      jointSummaryLine(
        facts({
          daysNoted: 4,
          exerciseDays: 0,
          easyDays: 1,
          hardDays: 1,
          flareDays: 0,
          avgPain: 5,
        }),
        true,
      ),
    ).toBe(
      "Noted joint pain on 4 days: some pain on most days; average pain 5 of 10, 1 hard day.",
    );
    expect(
      jointSummaryLine(facts({ daysNoted: 0, exerciseDays: 1 }), true),
    ).toBe("Did the joint exercises on 1 day.");
    expect(
      jointSummaryLine(facts({ daysNoted: 0, exerciseDays: 0 }), true),
    ).toBeNull();
  });
});
