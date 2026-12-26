import { describe, expect, it } from "vitest";
import { quitMilestone, quitProgress, quitTimeline, rupees } from "./quit";

const plan = { quitDate: "2026-12-20", costPerDay: 150, perDay: 10 };

describe("Plan N1: quit tobacco", () => {
  it("counts unticked past days as free, today only once ticked, and slips apart", () => {
    const p = quitProgress(
      plan,
      [
        { day: "2026-12-22", status: "slip" },
        { day: "2026-12-24", status: "free" },
      ],
      "2026-12-26",
    );
    // 20..25 are past (6 days), one a slip → 5 free; today not ticked.
    expect(p.freeDays).toBe(5);
    expect(p.slips).toBe(1);
    expect(p.streak).toBe(3); // 23, 24, 25
    expect(p.moneySaved).toBe(750);
    expect(p.notUsed).toBe(50);
    const q = quitProgress(
      plan,
      [{ day: "2026-12-26", status: "free" }],
      "2026-12-26",
    );
    expect(q.freeDays).toBe(7);
    expect(q.streak).toBe(7);
  });

  it("counts down before the quit date", () => {
    const p = quitProgress(plan, [], "2026-12-17");
    expect(p.started).toBe(false);
    expect(p.daysToGo).toBe(3);
    expect(p.freeDays).toBe(0);
  });

  it("picks the largest milestone reached", () => {
    expect(quitMilestone(0)).toBeNull();
    expect(quitMilestone(1)).toBe(1);
    expect(quitMilestone(13)).toBe(7);
    expect(quitMilestone(400)).toBe(365);
  });

  it("shows the timeline for what was used, in dd/mm/yyyy", () => {
    const smoke = quitTimeline(["cigarette"], "2026-12-20", "2026-12-26");
    expect(smoke.some((t) => t.key === "mouth3w")).toBe(false);
    expect(smoke.find((t) => t.key === "taste3d")).toMatchObject({
      dateLabel: "23/12/2026",
      reached: true,
    });
    const chew = quitTimeline(["smokeless"], "2026-12-20", "2026-12-26");
    expect(chew.some((t) => t.key === "co12h")).toBe(false);
    expect(chew.find((t) => t.key === "mouth3w")).toMatchObject({
      dateLabel: "10/01/2027",
      reached: false,
    });
  });

  it("formats rupees the Indian way", () => {
    expect(rupees(150000)).toBe("₹1,50,000");
  });
});
