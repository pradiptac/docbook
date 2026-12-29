import { describe, expect, it } from "vitest";
import { comingFirst, visitIsOver } from "./visit-time";

const now = Date.parse("2026-12-29T09:00:00.000Z");
const visit = (id: string, startsAt: string, status = "CONFIRMED") => ({
  id,
  status,
  startsAt,
  endsAt: new Date(Date.parse(startsAt) + 15 * 60_000).toISOString(),
});

describe("visit time", () => {
  it("counts a visit that nobody closed as over an hour after its end", () => {
    expect(visitIsOver(visit("a", "2026-12-21T16:00:00.000Z"), now)).toBe(true);
    expect(visitIsOver(visit("b", "2026-12-29T08:00:00.000Z"), now)).toBe(false);
    expect(visitIsOver(visit("c", "2026-12-29T07:45:00.000Z"), now)).toBe(true);
    expect(visitIsOver(visit("d", "2026-12-30T08:00:00.000Z"), now)).toBe(false);
  });

  it("lists coming visits first, then past ones from the newest", () => {
    const rows = [
      visit("old", "2026-12-01T08:00:00.000Z", "COMPLETED"),
      visit("missed", "2026-12-21T16:00:00.000Z"),
      visit("soon", "2026-12-30T08:00:00.000Z"),
      visit("cancelled", "2026-12-31T08:00:00.000Z", "CANCELLED"),
      visit("later", "2027-01-05T08:00:00.000Z"),
    ];
    expect(comingFirst(rows, (v) => v.status === "CONFIRMED", now).map((v) => v.id)).toEqual(["soon", "later", "cancelled", "missed", "old"]);
  });
});
