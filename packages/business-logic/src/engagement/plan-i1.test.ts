import { describe, expect, it } from "vitest";
import {
  istWeekStart,
  pickTip,
  seedOf,
  tipAudienceTags,
  tipFits,
} from "./daily-tips";
import { BUILTIN_TIPS, TIP_AUDIENCES, TIP_TOPICS } from "./tip-library";

describe("daily tips", () => {
  it("finds the Monday of the week", () => {
    expect(istWeekStart("2026-12-25")).toBe("2026-12-21"); // Friday
    expect(istWeekStart("2026-12-21")).toBe("2026-12-21"); // Monday
    expect(istWeekStart("2026-12-27")).toBe("2026-12-21"); // Sunday
    expect(istWeekStart("2027-01-01")).toBe("2026-12-28");
  });

  it("matches audience words to the person", () => {
    expect(
      tipAudienceTags({
        age: 67,
        sex: "female",
        pregnant: false,
        hasYoungChild: false,
        programmes: ["hypertension", "pregnancy"],
      }).sort(),
    ).toEqual(["hypertension", "older", "pregnancy", "women"]);
    expect(
      tipAudienceTags({
        age: 30,
        sex: null,
        pregnant: false,
        hasYoungChild: true,
        programmes: ["unknown"],
      }),
    ).toEqual(["child"]);
  });

  it("filters by audience and month", () => {
    expect(tipFits({ audience: [], months: [] }, [], 3)).toBe(true);
    expect(tipFits({ audience: ["diabetes"], months: [] }, ["older"], 3)).toBe(
      false,
    );
    expect(
      tipFits({ audience: ["diabetes"], months: [] }, ["diabetes"], 3),
    ).toBe(true);
    expect(tipFits({ audience: [], months: [6, 7] }, [], 3)).toBe(false);
    expect(tipFits({ audience: [], months: [6, 7] }, [], 7)).toBe(true);
  });

  it("picks the same tip for the same seed and prefers unseen ones", () => {
    const items = [
      { id: "a", audience: [] },
      { id: "b", audience: [] },
      { id: "c", audience: ["diabetes"] },
    ];
    const s = seedOf("user:2026-12-25");
    expect(pickTip(items, new Set(), s)).toEqual(pickTip(items, new Set(), s));
    expect(pickTip(items, new Set(["a", "b"]), 1)?.id).toBe("c");
    // Everything seen: still shows something.
    expect(pickTip(items, new Set(["a", "b", "c"]), 3)).not.toBeNull();
    // Even seed prefers a targeted tip when one is unseen.
    expect(pickTip(items, new Set(), 2)?.id).toBe("c");
    expect(pickTip([], new Set(), 1)).toBeNull();
  });

  it("has a complete built-in library", () => {
    const keys = new Set<string>();
    for (const t of BUILTIN_TIPS) {
      expect(keys.has(t.key)).toBe(false);
      keys.add(t.key);
      expect(TIP_TOPICS).toContain(t.topic);
      expect(t.titleHi.trim().length).toBeGreaterThan(0);
      expect(t.bodyHi.trim().length).toBeGreaterThan(0);
      expect(t.body).not.toMatch(/!/);
      for (const a of t.audience ?? []) expect(TIP_AUDIENCES).toContain(a);
      if (t.kind === "quiz") expect(typeof t.answer).toBe("boolean");
    }
    expect(
      BUILTIN_TIPS.filter((t) => t.kind === "tip").length,
    ).toBeGreaterThanOrEqual(30);
    expect(
      BUILTIN_TIPS.filter((t) => t.kind === "quiz").length,
    ).toBeGreaterThanOrEqual(10);
  });
});
