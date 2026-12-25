import { describe, expect, it } from "vitest";
import {
  cleanTag,
  cleanTags,
  MAX_TAGS_PER_PATIENT,
  STARTER_NOTE_TEMPLATES,
  SUGGESTED_TAGS,
} from "./patient-book";

describe("patient tags", () => {
  it("lower-cases, trims and squeezes spaces", () => {
    expect(cleanTag("  Needs   HINDI ")).toBe("needs hindi");
    expect(cleanTag("High BP!!")).toBe("high bp");
    expect(cleanTag("Type-2 diabetes+")).toBe("type-2 diabetes+");
  });

  it("keeps Indian scripts and drops symbols", () => {
    expect(cleanTag("मधुमेह")).toBe("मधुमेह");
    expect(cleanTag("<b>vip</b>")).toBe("b vip b");
  });

  it("rejects empty, one-letter and non-text tags and cuts long ones", () => {
    expect(cleanTag("")).toBeNull();
    expect(cleanTag("x")).toBeNull();
    expect(cleanTag("!!!")).toBeNull();
    expect(cleanTag(42)).toBeNull();
    expect(cleanTag("a".repeat(40))).toHaveLength(24);
  });

  it("de-duplicates and caps the list", () => {
    expect(cleanTags(["Diabetic", "diabetic ", "elderly"])).toEqual([
      "diabetic",
      "elderly",
    ]);
    expect(
      cleanTags(Array.from({ length: 12 }, (_, i) => `tag ${i}`)),
    ).toHaveLength(MAX_TAGS_PER_PATIENT);
    expect(cleanTags("diabetic")).toEqual([]);
  });

  it("suggests clean tags", () => {
    for (const t of SUGGESTED_TAGS) expect(cleanTag(t)).toBe(t);
  });
});

describe("visit note templates", () => {
  it("ready-made templates have a short unique title and fill every box", () => {
    const titles = STARTER_NOTE_TEMPLATES.map((t) => t.title.toLowerCase());
    expect(new Set(titles).size).toBe(titles.length);
    for (const t of STARTER_NOTE_TEMPLATES) {
      expect(t.title.length).toBeLessThanOrEqual(40);
      expect(
        t.chiefComplaint && t.examination && t.assessment && t.plan,
      ).toBeTruthy();
    }
  });
});
