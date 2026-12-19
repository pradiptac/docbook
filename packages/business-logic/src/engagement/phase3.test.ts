import { describe, expect, it } from "vitest";
import { npsOf } from "./clinic-ops";
import { scoreProfile } from "./insights";

describe("npsOf", () => {
  it("is promoters minus detractors as a percentage", () => {
    expect(npsOf([10, 9, 8, 7, 6, 3])).toEqual({ score: 0, responses: 6, promoters: 2, detractors: 2 });
    expect(npsOf([10, 10, 9]).score).toBe(100);
    expect(npsOf([0, 5, 6]).score).toBe(-100);
    expect(npsOf([9, 7]).score).toBe(50);
  });
  it("has no score without responses", () => {
    expect(npsOf([]).score).toBeNull();
  });
});

describe("scoreProfile", () => {
  const item = (done: boolean, weight: number) => ({ key: String(weight), label: "", href: "", done, weight });
  it("weights completed items", () => {
    expect(scoreProfile([item(true, 15), item(false, 5)])).toBe(75);
    expect(scoreProfile([item(true, 10), item(true, 10)])).toBe(100);
    expect(scoreProfile([])).toBe(0);
  });
});
