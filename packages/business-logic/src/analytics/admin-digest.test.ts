import { describe, expect, it } from "vitest";
import { adminDigestText, digestAlerts, fmtChange, isAdminDigestWindow, parseDigestRecipients, type DigestAlertInput } from "./admin-digest";

const quiet: DigestAlertInput = {
  zeroSearches: [],
  zeroSearchTotal: 0,
  zeroSearchPrev: 0,
  unbookable: [],
  unbookableCount: 0,
  pendingVerifications: 0,
  staleTickets: 0,
  failedPayments: 0,
};

describe("digest alerts", () => {
  it("is empty on a quiet week", () => {
    expect(digestAlerts(quiet)).toEqual([]);
  });
  it("flags each problem with counts", () => {
    const a = digestAlerts({
      ...quiet,
      zeroSearches: [{ term: "dermatologist", count: 4 }],
      zeroSearchTotal: 6,
      zeroSearchPrev: 3,
      unbookable: [{ name: "Dr A", slug: "dr-a" }],
      unbookableCount: 1,
      pendingVerifications: 2,
      staleTickets: 1,
      failedPayments: 5,
    });
    expect(a.map((x) => x.key)).toEqual(["zero_searches", "unbookable", "verifications", "tickets", "failed_payments"]);
    expect(a[0]!.title).toBe("6 searches found nothing");
    expect(a[0]!.detail).toContain("dermatologist (4)");
    expect(a[0]!.detail).toContain("last week 3 (+100%)");
    expect(a[1]!.title).toBe("1 approved doctor cannot be booked");
    expect(a[2]!.title).toBe("2 verifications waiting over 72 hours");
    expect(a[3]!.title).toBe("1 support ticket open over 48 hours");
  });
});

describe("formatting", () => {
  it("formats change", () => {
    expect(fmtChange(null)).toBe("new");
    expect(fmtChange(0)).toBe("no change");
    expect(fmtChange(12.5)).toBe("+12.5%");
    expect(fmtChange(-3)).toBe("-3%");
  });
  it("writes a plain-text body", () => {
    const text = adminDigestText(
      {
        range: { from: "2026-12-15", to: "2026-12-21" },
        totals: { visitors: 1200, views: 4000, bookings: 30, revenuePaise: 1_500_000, signups: 40 },
        change: { visitors: 10, views: null, bookings: -5, revenue: 0, signups: 2 },
        alerts: digestAlerts({ ...quiet, failedPayments: 2 }),
      },
      "https://docbook.example/",
    );
    expect(text).toContain("- Visitors: 1,200 (+10%)");
    expect(text).toContain("- Page views: 4,000 (new)");
    expect(text).toContain("- Revenue: ₹15,000 (no change)");
    expect(text).toContain("2 payments failed this week");
    expect(text).toContain("https://docbook.example/admin/analytics");
    expect(adminDigestText({ range: { from: "a", to: "b" }, totals: { visitors: 0, views: 0, bookings: 0, revenuePaise: 0, signups: 0 }, change: { visitors: 0, views: 0, bookings: 0, revenue: 0, signups: 0 }, alerts: [] }, "")).toContain(
      "Nothing needs attention this week.",
    );
  });
  it("parses recipients", () => {
    expect(parseDigestRecipients(" a@x.in, bad, A@x.in ,b@y.com")).toEqual(["a@x.in", "b@y.com"]);
    expect(parseDigestRecipients(null)).toEqual([]);
  });
  it("runs Monday 8–11 am IST", () => {
    // 2026-12-21 is a Monday. 03:00 UTC = 08:30 IST.
    expect(isAdminDigestWindow(new Date("2026-12-21T03:00:00Z"))).toBe(true);
    expect(isAdminDigestWindow(new Date("2026-12-21T06:00:00Z"))).toBe(false);
    expect(isAdminDigestWindow(new Date("2026-12-22T03:00:00Z"))).toBe(false);
  });
});
