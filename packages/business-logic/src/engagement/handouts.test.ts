import { describe, expect, it } from "vitest";
import { BUILTIN_HANDOUTS, parseHandout } from "./handout-library";
import { suggestHandouts } from "./handouts";

describe("handout library", () => {
  it("has unique keys, both languages and the same sections in each", () => {
    expect(new Set(BUILTIN_HANDOUTS.map((h) => h.key)).size).toBe(
      BUILTIN_HANDOUTS.length,
    );
    for (const h of BUILTIN_HANDOUTS) {
      const en = parseHandout(h.bodyEn);
      const hi = parseHandout(h.bodyHi);
      expect(h.titleHi).toMatch(/[\u0900-\u097f]/);
      expect(en.filter((b) => b.kind === "h").length).toBe(
        hi.filter((b) => b.kind === "h").length,
      );
      expect(en.filter((b) => b.kind === "li").length).toBe(
        hi.filter((b) => b.kind === "li").length,
      );
      expect(h.tags.length).toBeGreaterThan(0);
    }
  });

  it("parses headings, bullets and paragraphs", () => {
    expect(
      parseHandout("Intro line\n\n## Do\n- one\n* two\n• three\nplain"),
    ).toEqual([
      { kind: "p", text: "Intro line" },
      { kind: "h", text: "Do" },
      { kind: "li", text: "one" },
      { kind: "li", text: "two" },
      { kind: "li", text: "three" },
      { kind: "p", text: "plain" },
    ]);
  });
});

describe("suggestions", () => {
  const items = BUILTIN_HANDOUTS.map((h) => ({ key: h.key, tags: h.tags }));

  it("matches the diagnosis text", () => {
    expect(
      suggestHandouts(items, "Dengue fever, NS1 positive").map((h) => h.key)[0],
    ).toBe("dengue");
    expect(
      suggestHandouts(items, "Type 2 diabetes mellitus (T2DM)").map(
        (h) => h.key,
      ),
    ).toContain("diabetes_diet");
    expect(
      suggestHandouts(items, "Essential hypertension").map((h) => h.key),
    ).toContain("high_bp");
    expect(
      suggestHandouts(items, "Acute gastroenteritis with dehydration").map(
        (h) => h.key,
      ),
    ).toContain("diarrhoea_ors");
  });

  it("returns nothing for empty or unrelated text, and limits results", () => {
    expect(suggestHandouts(items, "")).toEqual([]);
    expect(suggestHandouts(items, "fracture of left radius")).toEqual([]);
    expect(
      suggestHandouts(items, "fever cough cold uti asthma acidity", 3).length,
    ).toBe(3);
  });
});
