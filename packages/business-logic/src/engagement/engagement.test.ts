import { describe, expect, it } from "vitest";
import { inQuietHours } from "./inbox";
import { activeRunningLate } from "./doctor-day";
import { istDateString, istMinuteOfDay } from "./dates";

describe("inQuietHours", () => {
  it("is off without a window", () => {
    expect(inQuietHours({ quietStartMin: null, quietEndMin: null }, 100)).toBe(false);
  });
  it("handles a same-day window", () => {
    const p = { quietStartMin: 13 * 60, quietEndMin: 15 * 60 };
    expect(inQuietHours(p, 14 * 60)).toBe(true);
    expect(inQuietHours(p, 15 * 60)).toBe(false);
  });
  it("handles a window that wraps midnight", () => {
    const p = { quietStartMin: 22 * 60, quietEndMin: 7 * 60 };
    expect(inQuietHours(p, 23 * 60)).toBe(true);
    expect(inQuietHours(p, 6 * 60)).toBe(true);
    expect(inQuietHours(p, 12 * 60)).toBe(false);
  });
});

describe("activeRunningLate", () => {
  const now = new Date("2026-12-19T06:00:00Z");
  it("returns minutes until the notice lapses", () => {
    expect(activeRunningLate({ runningLateMin: 30, runningLateUntil: new Date("2026-12-19T18:30:00Z") }, now)).toBe(30);
    expect(activeRunningLate({ runningLateMin: 30, runningLateUntil: new Date("2026-12-19T05:00:00Z") }, now)).toBeNull();
    expect(activeRunningLate({ runningLateMin: null, runningLateUntil: null }, now)).toBeNull();
  });
});

describe("IST dates", () => {
  it("rolls over at IST midnight", () => {
    // 19:00 UTC = 00:30 IST next day
    const t = new Date("2026-12-19T19:00:00Z");
    expect(istDateString(t)).toBe("2026-12-20");
    expect(istDateString(t, 1)).toBe("2026-12-21");
    expect(istMinuteOfDay(t)).toBe(30);
  });
});
