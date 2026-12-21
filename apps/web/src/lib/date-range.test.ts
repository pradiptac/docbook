import { describe, expect, it } from "vitest";
import { parseDateRange, rangeQuery } from "./date-range";

const now = new Date("2026-12-21T06:00:00Z"); // 21 Dec 2026, IST

describe("parseDateRange", () => {
  it("defaults to the last 6 months", () => {
    const r = parseDateRange({}, "last-6", now);
    expect([r.fromDay, r.toDay]).toEqual(["2026-07-01", "2026-12-21"]);
    expect(r.from.toISOString()).toBe("2026-06-30T18:30:00.000Z");
    expect(r.to.toISOString()).toBe("2026-12-21T18:30:00.000Z");
  });
  it("knows the Indian financial year", () => {
    expect(parseDateRange({ range: "this-fy" }, "last-6", now).fromDay).toBe("2026-04-01");
    const last = parseDateRange({ range: "last-fy" }, "last-6", now);
    expect([last.fromDay, last.toDay]).toEqual(["2025-04-01", "2026-03-31"]);
    expect(parseDateRange({ range: "last-month" }, "last-6", now).toDay).toBe("2026-11-30");
  });
  it("takes custom dates, swaps, clamps to today and to 24 months", () => {
    const r = parseDateRange({ range: "custom", from: "2026-12-31", to: "2026-10-05" }, "last-6", now);
    expect([r.fromDay, r.toDay, r.preset]).toEqual(["2026-10-05", "2026-12-21", "custom"]);
    expect(parseDateRange({ from: "2019-01-01", to: "2026-12-01" }, "last-6", now).fromDay).toBe("2025-01-01");
    expect(rangeQuery(r)).toBe("range=custom&from=2026-10-05&to=2026-12-21");
  });
  it("ignores bad dates", () => {
    expect(parseDateRange({ range: "custom", from: "2026-02-31", to: "x" }, "last-6", now).preset).toBe("last-6");
  });
});
