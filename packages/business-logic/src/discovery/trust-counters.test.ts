import { describe, expect, it } from "vitest";
import { DEFAULT_TRUST_MINIMUMS, visibleTrustCounters, type TrustCounters } from "./trust-counters";

const big: TrustCounters = {
  verifiedDoctors: 120,
  completedVisits: 4300,
  cities: 9,
  averageRating: 4.66,
  reviewCount: 310,
};

describe("trust counters", () => {
  it("shows every figure at or above its minimum, rating rounded", () => {
    expect(visibleTrustCounters(big)).toEqual([
      { key: "verifiedDoctors", value: 120 },
      { key: "completedVisits", value: 4300 },
      { key: "cities", value: 9 },
      { key: "averageRating", value: 4.7 },
    ]);
  });

  it("hides figures below the minimum", () => {
    const small: TrustCounters = {
      verifiedDoctors: 9,
      completedVisits: 99,
      cities: 2,
      averageRating: 5,
      reviewCount: 3,
    };
    expect(visibleTrustCounters(small)).toEqual([]);
    expect(DEFAULT_TRUST_MINIMUMS.averageRating).toBeGreaterThan(3);
  });

  it("uses admin minimums from the section props", () => {
    const shown = visibleTrustCounters(big, { verifiedDoctors: 500, cities: 1, averageRating: 1000 });
    expect(shown.map((s) => s.key)).toEqual(["completedVisits", "cities"]);
  });

  it("never shows zero or a rating without reviews, even with minimum 0", () => {
    const none: TrustCounters = {
      verifiedDoctors: 0,
      completedVisits: 0,
      cities: 0,
      averageRating: null,
      reviewCount: 0,
    };
    const zeros = { verifiedDoctors: 0, completedVisits: 0, cities: 0, averageRating: 0 };
    expect(visibleTrustCounters(none, zeros)).toEqual([]);
  });
});
