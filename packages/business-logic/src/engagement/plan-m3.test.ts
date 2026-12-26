import { describe, expect, it } from "vitest";
import {
  familySummaryText,
  flagWeight,
  monthName,
  olderFlags,
  previousMonth,
  type OlderSignals,
} from "./older-care";

const base: OlderSignals = {
  falls30: [],
  riskScore: null,
  riskDay: null,
  usesCheckin: false,
  checkinSince: null,
  checked14: 0,
  unwell14: 0,
  window14: 0,
};

describe("Plan M3: doctor and clinic view", () => {
  it("flags falls, risk, unwell days and missed check-ins, worst first", () => {
    const today = "2026-12-26";
    expect(olderFlags(base, today)).toEqual([]);
    const f = olderFlags(
      {
        ...base,
        falls30: [{ day: "2026-12-20", place: "Bathroom", serious: true }],
        riskScore: 5,
        riskDay: "2026-12-01",
        usesCheckin: true,
        window14: 14,
        checked14: 8,
        unwell14: 3,
      },
      today,
    );
    expect(f.map((x) => x.key)).toEqual([
      "fallSerious",
      "risk",
      "unwell",
      "missed",
    ]);
    expect(f[0]!.text).toContain("20/12/2026");
    expect(f[3]!.text).toBe("Missed 6 of 14 daily check-ins");
    expect(flagWeight(f)).toBe(9);
    // Only "check due" is information, not a reason to call.
    const due = olderFlags(
      { ...base, usesCheckin: true, window14: 14, checked14: 14 },
      today,
    );
    expect(due.map((x) => x.key)).toEqual(["riskDue"]);
    expect(flagWeight(due)).toBe(0);
    // A new check-in user isn't flagged for missed days yet.
    expect(
      olderFlags(
        {
          ...base,
          usesCheckin: true,
          window14: 3,
          checked14: 0,
          riskDay: "2026-12-01",
          riskScore: 1,
        },
        today,
      ),
    ).toEqual([]);
  });

  it("works out last month and its name", () => {
    expect(previousMonth("2026-12-03")).toEqual({
      key: "2026-11",
      first: "2026-11-01",
      last: "2026-11-30",
    });
    expect(previousMonth("2027-01-02")).toEqual({
      key: "2026-12",
      first: "2026-12-01",
      last: "2026-12-31",
    });
    expect(previousMonth("2028-03-01").last).toBe("2028-02-29");
    expect(monthName("2026-11")).toBe("November");
  });

  it("writes a calm month summary", () => {
    expect(
      familySummaryText("Asha", {
        checkinDays: 30,
        checked: 27,
        unwell: 2,
        falls: [{ place: "Bathroom", serious: false }],
        safety: { safe: 9, of: 14, answered: 15 },
        riskDue: true,
        riskScore: null,
      }),
    ).toBe(
      "Checked in on 27 of 30 days, not well on 2. 1 fall noted (bathroom). Home safety: 9 of 14 safe. Asha's yearly fall-risk check is due.",
    );
    expect(
      familySummaryText("Asha", {
        checkinDays: null,
        checked: 0,
        unwell: 0,
        falls: [],
        safety: null,
        riskDue: false,
        riskScore: 5,
      }),
    ).toBe("No falls noted. The last fall-risk check showed a higher risk.");
  });
});
