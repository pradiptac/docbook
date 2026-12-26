import { describe, expect, it } from "vitest";
import { mindCheckPointDays, mindSummaryLine } from "./mind-rewards";
import { EARN_LABEL, pointsTable } from "./care-points";
import { familySummaryText } from "./older-care";

describe("Plan P3: Calm mind rewards and family", () => {
  it("gives check points at most once every 13 days", () => {
    expect(
      mindCheckPointDays([
        "2027-01-01",
        "2027-01-05",
        "2027-01-14",
        "2027-01-20",
        "2027-01-27",
      ]),
    ).toEqual(["2027-01-01", "2027-01-14", "2027-01-27"]);
    expect(mindCheckPointDays([])).toEqual([]);
  });

  it("has points and labels for a week of notes and a check", () => {
    expect(pointsTable(20).mindWeek).toBe(5);
    expect(pointsTable(20).mindCheck).toBe(5);
    expect(EARN_LABEL.mindWeek).toBe("A full week of mood notes");
    expect(EARN_LABEL.mindCheck).toBe("Two-week mood check done");
  });

  it("tells family only the days noted unless the person shares how they are doing", () => {
    const f = { logged: 20, good: 12, low: 3, sleepAvg: 435, checks: 2 };
    expect(mindSummaryLine(f, false)).toBe(
      "Kept a mood and sleep diary on 20 days.",
    );
    expect(mindSummaryLine(f, true)).toBe(
      "Noted their mood on 20 days: 12 good, 3 low; slept about 7 h 15 min a night.",
    );
    expect(mindSummaryLine({ ...f, sleepAvg: 420 }, true)).toBe(
      "Noted their mood on 20 days: 12 good, 3 low; slept about 7 h a night.",
    );
    expect(mindSummaryLine({ ...f, logged: 0 }, true)).toBeNull();
    const text = familySummaryText("Asha", {
      checkinDays: null,
      checked: 0,
      unwell: 0,
      falls: [],
      safety: null,
      riskDue: false,
      riskScore: null,
      older: false,
      mind: mindSummaryLine(f, false),
    });
    expect(text).toBe("Kept a mood and sleep diary on 20 days.");
    expect(text).not.toMatch(/low|good|slept/);
  });
});
