import { describe, expect, it } from "vitest";
import { __queueTest, todayIstDateString } from "./queue";

describe("OPD queue helpers", () => {
  it("formats today as YYYY-MM-DD in IST", () => {
    const s = todayIstDateString(new Date("2026-12-15T20:30:00.000Z"));
    // 20:30 UTC = 02:00 IST next day
    expect(s).toBe("2026-12-16");
  });

  it("builds IST day bounds spanning 24h", () => {
    const { start, end, queueDate } = __queueTest.istDayBounds("2026-12-15");
    expect(end.getTime() - start.getTime()).toBe(24 * 60 * 60 * 1000);
    expect(queueDate.toISOString().startsWith("2026-12-15")).toBe(true);
  });
});
