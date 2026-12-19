import { describe, expect, it } from "vitest";
import { activeBreak, breakHidesUntil } from "./breaks";

const now = new Date("2026-12-19T06:00:00Z"); // 11:30 IST

describe("doctor breaks", () => {
  it("timed break runs until its end", () => {
    const b = activeBreak({ breakStartedAt: now, breakUntil: new Date("2026-12-19T06:30:00Z"), breakReason: "lunch" }, now);
    expect(b?.until).toBe("2026-12-19T06:30:00.000Z");
    expect(b?.reasonLabel).toBe("Lunch / tea");
    expect(breakHidesUntil(b!, now).toISOString()).toBe("2026-12-19T06:30:00.000Z");
    expect(activeBreak({ breakStartedAt: now, breakUntil: new Date("2026-12-19T05:59:00Z"), breakReason: null }, now)).toBeNull();
  });

  it("open break lasts the IST day and hides the next hour of slots", () => {
    const b = activeBreak({ breakStartedAt: now, breakUntil: null, breakReason: "unknown" }, now);
    expect(b?.until).toBeNull();
    expect(b?.reason).toBeNull();
    expect(breakHidesUntil(b!, now).toISOString()).toBe("2026-12-19T07:00:00.000Z");
    const nextDay = new Date("2026-12-19T19:00:00Z"); // 00:30 IST on the 20th
    expect(activeBreak({ breakStartedAt: now, breakUntil: null, breakReason: null }, nextDay)).toBeNull();
  });

  it("no break when never started", () => {
    expect(activeBreak({ breakStartedAt: null, breakUntil: null, breakReason: null }, now)).toBeNull();
  });
});
