import { describe, expect, it } from "vitest";
import {
  applyStockDelta,
  assertCanRequestRefill,
  doseStockDelta,
  normaliseStockInput,
  stockDaysLeft,
  stockLevel,
} from "./refills";

describe("stockDaysLeft", () => {
  it("divides the stock by doses a day, rounding down", () => {
    expect(stockDaysLeft(10, 2)).toBe(5);
    expect(stockDaysLeft(9, 2)).toBe(4);
    expect(stockDaysLeft(7, 3)).toBe(2);
    expect(stockDaysLeft(1, 2)).toBe(0);
    expect(stockDaysLeft(0, 1)).toBe(0);
  });
  it("is unknown without stock or without times", () => {
    expect(stockDaysLeft(null, 2)).toBeNull();
    expect(stockDaysLeft(undefined, 2)).toBeNull();
    expect(stockDaysLeft(10, 0)).toBeNull();
  });
  it("never goes negative", () => {
    expect(stockDaysLeft(-3, 1)).toBe(0);
  });
});

describe("stockLevel", () => {
  it("is ok above the reorder point, low at or under it, out at zero", () => {
    expect(stockLevel(6, 5)).toBe("ok");
    expect(stockLevel(5, 5)).toBe("low");
    expect(stockLevel(1, 5)).toBe("low");
    expect(stockLevel(0, 5)).toBe("out");
    expect(stockLevel(null, 5)).toBeNull();
  });
});

describe("dose stock changes", () => {
  it("uses one when a dose becomes taken and gives it back on undo", () => {
    expect(doseStockDelta(null, "taken")).toBe(-1);
    expect(doseStockDelta("skipped", "taken")).toBe(-1);
    expect(doseStockDelta("taken", null)).toBe(1);
    expect(doseStockDelta("taken", "skipped")).toBe(1);
  });
  it("does nothing when marking taken twice or skipping", () => {
    expect(doseStockDelta("taken", "taken")).toBe(0);
    expect(doseStockDelta(null, "skipped")).toBe(0);
    expect(doseStockDelta("skipped", null)).toBe(0);
  });
  it("never goes below zero and leaves unknown stock alone", () => {
    expect(applyStockDelta(1, -1)).toBe(0);
    expect(applyStockDelta(0, -1)).toBe(0);
    expect(applyStockDelta(3, 1)).toBe(4);
    expect(applyStockDelta(null, -1)).toBeNull();
  });
});

describe("normaliseStockInput", () => {
  it("accepts a count and a reorder point from the list", () => {
    expect(normaliseStockInput({ pillsLeft: "30", refillAtPills: "7" })).toEqual({ pillsLeft: 30, refillAtPills: 7 });
    expect(normaliseStockInput({ pillsLeft: "" })).toEqual({ pillsLeft: null });
    expect(normaliseStockInput({})).toEqual({});
  });
  it("rejects negative counts and other reorder points", () => {
    expect(() => normaliseStockInput({ pillsLeft: -1 })).toThrow();
    expect(() => normaliseStockInput({ refillAtPills: 4 })).toThrow();
  });
});

describe("one open refill request per medicine", () => {
  it("allows the first request for a prescribed medicine", () => {
    expect(() => assertCanRequestRefill({ fromPrescription: true, doctorKnown: true, openRequests: 0 })).not.toThrow();
  });
  it("refuses a second open request", () => {
    expect(() => assertCanRequestRefill({ fromPrescription: true, doctorKnown: true, openRequests: 1 })).toThrow(
      /already asked/,
    );
  });
  it("refuses medicines that were not prescribed", () => {
    expect(() => assertCanRequestRefill({ fromPrescription: false, doctorKnown: false, openRequests: 0 })).toThrow(
      /from a prescription/,
    );
  });
});
