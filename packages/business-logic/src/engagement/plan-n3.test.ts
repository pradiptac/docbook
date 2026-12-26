import { describe, expect, it } from "vitest";
import {
  quitDayReached,
  quitSpanFacts,
  quitSummaryLine,
  stayCheckDue,
  tickedFreeDay,
} from "./quit-rewards";
import { familySummaryText } from "./older-care";
import { pointsTable, EARN_LABEL } from "./care-points";

describe("Plan N3: rewards and staying quit", () => {
  it("counts only ticked tobacco-free days for care points", () => {
    const days = [
      { day: "2027-01-01", status: "free" },
      { day: "2027-01-02", status: "slip" },
      { day: "2027-01-04", status: "free" },
      { day: "2026-12-30", status: "free" },
    ];
    expect(tickedFreeDay("2027-01-01", days, 1)).toBe("2027-01-01");
    expect(tickedFreeDay("2027-01-01", days, 2)).toBe("2027-01-04");
    expect(tickedFreeDay("2027-01-01", days, 3)).toBeNull();
    const t = pointsTable(40);
    expect([t.quit1, t.quit7, t.quit30, t.quit90]).toEqual([10, 20, 40, 80]);
    expect(EARN_LABEL.quit90).toBe("90 days tobacco-free");
  });

  it("finds the day 90 tobacco-free days were reached", () => {
    const days = [{ day: "2027-01-10", status: "slip" }];
    // Today counts only once ticked; past blank days count as free.
    expect(quitDayReached("2027-01-01", [], "2027-04-01", 90)).toBe(
      "2027-03-31",
    );
    expect(quitDayReached("2027-01-01", [], "2027-03-31", 90)).toBeNull();
    expect(
      quitDayReached(
        "2027-01-01",
        [{ day: "2027-03-31", status: "free" }],
        "2027-03-31",
        90,
      ),
    ).toBe("2027-03-31");
    expect(quitDayReached("2027-01-01", days, "2027-04-01", 90)).toBeNull();
    expect(quitDayReached("2027-01-01", days, "2027-04-02", 90)).toBe(
      "2027-04-01",
    );
  });

  it("asks the 6 and 12 month question once each", () => {
    const p = { status: "active", quitDate: "2027-01-01" };
    expect(stayCheckDue(p, [], "2027-06-29")).toBeNull();
    expect(stayCheckDue(p, [], "2027-06-30")).toBe(6);
    expect(stayCheckDue(p, [6], "2027-07-30")).toBeNull();
    expect(stayCheckDue(p, [6], "2028-01-01")).toBe(12);
    expect(stayCheckDue(p, [], "2028-01-01")).toBe(12);
    expect(stayCheckDue(p, [12], "2028-02-01")).toBeNull();
    expect(
      stayCheckDue({ ...p, status: "ended" }, [], "2028-01-01"),
    ).toBeNull();
  });

  it("writes the quit line of the monthly family summary", () => {
    const f = quitSpanFacts(
      { quitDate: "2027-03-10", costPerDay: 50 },
      [
        { day: "2027-03-12", status: "slip" },
        { day: "2027-03-20", status: "used" },
      ],
      "2027-03-01",
      "2027-03-31",
      "2027-04-02",
    )!;
    expect(f).toMatchObject({ days: 22, free: 20, slips: 1, used: 1 });
    expect(quitSummaryLine(f, false)).toBe(
      "Tobacco-free on 20 of 22 days (₹1,000 saved).",
    );
    expect(quitSummaryLine(f, true)).toBe(
      "Tobacco-free on 20 of 22 days, 2 days with a slip (₹1,000 saved).",
    );
    expect(
      quitSpanFacts(
        { quitDate: "2027-05-01", costPerDay: 0 },
        [],
        "2027-03-01",
        "2027-03-31",
        "2027-04-02",
      ),
    ).toBeNull();
    const text = familySummaryText("Asha", {
      checkinDays: null,
      checked: 0,
      unwell: 0,
      falls: [],
      safety: null,
      riskDue: false,
      riskScore: null,
      older: false,
      quit: "Tobacco-free on 5 of 5 days.",
    });
    expect(text).toBe("Tobacco-free on 5 of 5 days.");
  });
});
