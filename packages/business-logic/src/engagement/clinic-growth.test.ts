import { describe, expect, it } from "vitest";
import { noShowRisk } from "./no-show";
import { reorderFor } from "../clinics/inventory";

const base = {
  priorNoShows: 0,
  priorCompleted: 0,
  recentCancels: 0,
  leadDays: 1,
  firstVisit: false,
  payAtClinic: false,
  confirmed: false,
};

describe("noShowRisk", () => {
  it("is low for a regular patient booked a day ahead", () => {
    expect(noShowRisk({ ...base, priorCompleted: 5 }).level).toBe("low");
  });
  it("is high after two missed visits", () => {
    const r = noShowRisk({ ...base, priorNoShows: 2 });
    expect(r.level).toBe("high");
    expect(r.reasons[0]).toBe("Missed 2 visits before");
  });
  it("adds up long lead time, first visit and unpaid", () => {
    const r = noShowRisk({
      ...base,
      leadDays: 35,
      firstVisit: true,
      payAtClinic: true,
    });
    expect(r.score).toBe(38);
    expect(r.level).toBe("medium");
  });
  it("drops when the patient confirmed", () => {
    expect(
      noShowRisk({ ...base, priorNoShows: 1, leadDays: 20, confirmed: true })
        .level,
    ).toBe("low");
  });
  it("stays between 0 and 100", () => {
    expect(
      noShowRisk({
        ...base,
        priorNoShows: 9,
        recentCancels: 5,
        leadDays: 60,
        firstVisit: true,
        payAtClinic: true,
      }).score,
    ).toBe(100);
    expect(
      noShowRisk({ ...base, priorCompleted: 9, confirmed: true }).score,
    ).toBe(0);
  });
});

describe("reorderFor", () => {
  it("skips items with stock and slow use", () => {
    expect(
      reorderFor({ quantityOnHand: 100, reorderLevel: 10 }, 30, 30),
    ).toBeNull();
  });
  it("flags an item that runs out within two weeks", () => {
    const r = reorderFor({ quantityOnHand: 40, reorderLevel: 10 }, 90, 30)!;
    expect(r.usedPerDay).toBe(3);
    expect(r.daysLeft).toBe(13);
    expect(r.why).toBe("Runs out in about 13 days");
    expect(r.suggestQty).toBe(60); // 30 days of use + reorder level − stock
  });
  it("flags an item at the reorder level with no recorded use", () => {
    const r = reorderFor({ quantityOnHand: 4, reorderLevel: 5 }, 0, 30)!;
    expect(r.daysLeft).toBeNull();
    expect(r.why).toBe("At or below reorder level");
    expect(r.suggestQty).toBe(6);
  });
  it("says out of stock", () => {
    expect(reorderFor({ quantityOnHand: 0, reorderLevel: 2 }, 0, 3)!.why).toBe(
      "Out of stock",
    );
  });
  it("uses at least 7 tracked days so a new item's rate isn't inflated", () => {
    expect(
      reorderFor({ quantityOnHand: 20, reorderLevel: 5 }, 14, 1)!.usedPerDay,
    ).toBe(2);
  });
});
