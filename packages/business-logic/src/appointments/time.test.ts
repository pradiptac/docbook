import { describe, expect, it } from "vitest";
import {
  istDateDayOfWeek,
  istWallToUtc,
  parseHm,
  utcToIstParts,
} from "./time";

describe("IST time helpers", () => {
  it("parses HH:mm", () => {
    expect(parseHm("09:30")).toBe(9 * 60 + 30);
  });

  it("round-trips wall time through UTC", () => {
    const utc = istWallToUtc(2026, 12, 15, 9 * 60);
    const parts = utcToIstParts(utc);
    expect(parts.year).toBe(2026);
    expect(parts.month).toBe(12);
    expect(parts.day).toBe(15);
    expect(parts.hour).toBe(9);
    expect(parts.minute).toBe(0);
  });

  it("computes weekday in IST", () => {
    // 2026-12-15 is a Tuesday (2)
    expect(istDateDayOfWeek(2026, 12, 15)).toBe(2);
  });
});
