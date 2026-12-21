import { describe, expect, it } from "vitest";
import { ageFromDob, groupByMonth, mergeTimeline, type FamilyTimelineItem } from "./family-timeline";
import { isShareTokenShape, newShareToken, shareLinkState } from "./share-links";

const item = (id: string, at: string, type: FamilyTimelineItem["type"] = "visit"): FamilyTimelineItem => ({
  id,
  at,
  type,
  title: id,
  subtitle: null,
  href: null,
});

describe("mergeTimeline", () => {
  it("merges lists newest first", () => {
    const out = mergeTimeline(
      [item("v1", "2026-01-10T05:00:00Z"), item("v2", "2026-06-01T05:00:00Z")],
      [item("r1", "2026-03-15T00:00:00Z", "record")],
      [item("x1", "2025-12-31T23:00:00Z", "vital")],
    );
    expect(out.map((i) => i.id)).toEqual(["v2", "r1", "v1", "x1"]);
  });
  it("orders same-time items by type, then id", () => {
    const at = "2026-02-02T10:00:00Z";
    const out = mergeTimeline([item("b", at, "record"), item("a", at, "record"), item("c", at, "visit")]);
    expect(out.map((i) => i.id)).toEqual(["c", "a", "b"]);
  });
});

describe("groupByMonth", () => {
  it("groups by IST month in order", () => {
    const groups = groupByMonth(
      mergeTimeline([
        item("a", "2026-05-20T10:00:00Z"),
        item("b", "2026-05-02T10:00:00Z"),
        // 31 Mar 20:00 UTC is 1 Apr in India.
        item("c", "2026-03-31T20:00:00Z"),
      ]),
    );
    expect(groups.map((g) => [g.month, g.items.map((i) => i.id)])).toEqual([
      ["2026-05", ["a", "b"]],
      ["2026-04", ["c"]],
    ]);
  });
});

describe("ageFromDob", () => {
  it("counts whole years", () => {
    const now = new Date("2026-12-21T00:00:00Z");
    expect(ageFromDob(new Date("1990-12-21T00:00:00Z"), now)).toBe(36);
    expect(ageFromDob(new Date("1990-12-22T00:00:00Z"), now)).toBe(35);
    expect(ageFromDob(null, now)).toBeNull();
  });
});

describe("share link validity", () => {
  const now = new Date("2026-12-21T10:00:00Z");
  it("is active before it expires", () => {
    expect(shareLinkState({ expiresAt: new Date("2026-12-22T10:00:00Z"), revokedAt: null }, now)).toBe("active");
  });
  it("is expired from the expiry time on", () => {
    expect(shareLinkState({ expiresAt: now, revokedAt: null }, now)).toBe("expired");
    expect(shareLinkState({ expiresAt: new Date("2026-12-20T10:00:00Z"), revokedAt: null }, now)).toBe("expired");
  });
  it("is revoked even when not yet expired", () => {
    expect(shareLinkState({ expiresAt: new Date("2026-12-30T10:00:00Z"), revokedAt: now }, now)).toBe("revoked");
  });
  it("uses lowercase hex tokens", () => {
    const t = newShareToken();
    expect(isShareTokenShape(t)).toBe(true);
    expect(t).toBe(t.toLowerCase());
    expect(isShareTokenShape("ABC")).toBe(false);
    expect(isShareTokenShape(t.toUpperCase())).toBe(false);
  });
});
