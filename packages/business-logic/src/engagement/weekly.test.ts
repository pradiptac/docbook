import { describe, expect, it } from "vitest";
import { weekChange } from "./weekly";
import { REFERRAL_URGENCY } from "./referrals";

describe("weekChange", () => {
  it("says how this week compares", () => {
    expect(weekChange(12, 9)).toBe("+3 vs last week");
    expect(weekChange(4, 6)).toBe("-2 vs last week");
    expect(weekChange(5, 5)).toBe("same as last week");
  });
  it("lists urgency levels in order", () => {
    expect(REFERRAL_URGENCY).toEqual(["routine", "soon", "urgent"]);
  });
});
