import { describe, expect, it } from "vitest";
import { formatDate, formatDateKey, formatDateTime, formatIstDay } from "./format-ist";
import { dmyToKey, keyToDmy } from "@/components/forms/date-field";

describe("house date format dd/mm/yyyy", () => {
  it("formats instants in IST", () => {
    // 22/12/2026 05:00 UTC is 10:30 am in India.
    expect(formatDate("2026-12-22T05:00:00Z")).toBe("22/12/2026");
    expect(formatDateTime("2026-12-22T05:00:00Z")).toBe("22/12/2026, 10:30 am");
    // Late evening UTC is already the next day in India.
    expect(formatDate("2026-12-31T20:00:00Z")).toBe("01/01/2027");
    expect(formatIstDay("2026-12-22T05:00:00Z")).toBe("Tue, 22/12/2026");
  });

  it("formats calendar keys without shifting the day", () => {
    expect(formatDateKey("2026-03-07")).toBe("07/03/2026");
  });

  it("is empty for missing or bad values", () => {
    expect(formatDate(null)).toBe("");
    expect(formatDateTime("not a date")).toBe("");
  });
});

describe("DateField conversions", () => {
  it("round-trips keys and dd/mm/yyyy", () => {
    expect(keyToDmy("2026-12-18")).toBe("18/12/2026");
    expect(dmyToKey("18/12/2026")).toBe("2026-12-18");
    expect(dmyToKey("1/2/2027")).toBe("2027-02-01");
  });

  it("rejects dates that do not exist", () => {
    expect(dmyToKey("31/02/2026")).toBeNull();
    expect(dmyToKey("12/31/2026")).toBeNull();
    expect(dmyToKey("2026-12-18")).toBeNull();
  });
});
