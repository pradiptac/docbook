import { describe, expect, it } from "vitest";
import { analyticsToCsv } from "./csv";

describe("analyticsToCsv", () => {
  it("emits day and status sections", () => {
    const csv = analyticsToCsv("doctor", {
      series: {
        days: [
          { date: "2026-12-01", count: 2 },
          { date: "2026-12-02", count: 1 },
        ],
        byStatus: { CONFIRMED: 2, COMPLETED: 1 },
        total: 3,
      },
      walkInsLast14Days: 1,
    });
    expect(csv).toContain("date,bookings");
    expect(csv).toContain("2026-12-01,2");
    expect(csv).toContain("status,count");
    expect(csv).toContain("walkInsLast14Days,1");
  });
});
