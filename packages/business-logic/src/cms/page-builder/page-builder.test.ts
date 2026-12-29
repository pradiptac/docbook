import { describe, expect, it } from "vitest";
import {
  SECTION_DEFS,
  STARTER_TEMPLATES,
  checkDoc,
  createSection,
  defaultHomeDoc,
  isSectionLive,
  normalizeDoc,
  pickText,
  safeHref,
} from "./index";
import { createPreviewToken, verifyPreviewToken } from "../preview-token";

describe("normalizeDoc", () => {
  it("drops unknown section types and junk props", () => {
    const doc = normalizeDoc({
      sections: [
        { id: "a", type: "hero", props: { headline: { en: "Hi", xx: "bad" }, evil: "<script>" } },
        { id: "b", type: "nope" },
      ],
    });
    expect(doc.sections).toHaveLength(1);
    expect(doc.sections[0]!.props.headline).toEqual({ en: "Hi" });
    expect(doc.sections[0]!.props).not.toHaveProperty("evil");
  });

  it("de-duplicates section ids and fills design defaults", () => {
    const doc = normalizeDoc({ sections: [{ id: "x", type: "cta" }, { id: "x", type: "faq" }] });
    expect(new Set(doc.sections.map((s) => s.id)).size).toBe(2);
    expect(doc.sections[1]!.design.width).toBe("narrow");
  });

  it("rejects unsafe links and off-site images", () => {
    expect(safeHref("javascript:alert(1)")).toBe("");
    expect(safeHref("//evil.example")).toBe("");
    expect(safeHref("/search")).toBe("/search");
    expect(safeHref("https://example.com")).toBe("https://example.com");
    const doc = normalizeDoc({
      sections: [{ id: "a", type: "imageText", props: { image: { url: "https://evil/x.png", alt: "x", width: 1, height: 1 }, cta: { label: { en: "Go" }, href: "javascript:x" } } }],
    });
    expect(doc.sections[0]!.props.image).toBeNull();
    expect((doc.sections[0]!.props.cta as { href: string }).href).toBe("");
  });

  it("is stable when normalized twice", () => {
    const once = normalizeDoc(defaultHomeDoc("<p>x</p>"));
    expect(normalizeDoc(once)).toEqual(once);
  });
});

describe("checkDoc", () => {
  it("flags missing alt text and a hero that is not first", () => {
    const cta = createSection("cta")!;
    const hero = createSection("hero")!;
    const img = createSection("imageText")!;
    img.props.image = { url: "/api/v1/cms/images/a.webp", alt: "", width: 10, height: 10 };
    const issues = checkDoc({ version: 2, theme: { canvas: "calm", accent: "teal", radius: "round" }, sections: [cta, hero, img] });
    const text = issues.map((i) => i.message).join(" | ");
    expect(text).toMatch(/screen readers/i);
    expect(text).toMatch(/first/i);
  });

  it("errors when the page has nothing visible", () => {
    const s = createSection("cta")!;
    s.hidden = true;
    const issues = checkDoc({ version: 2, theme: { canvas: "calm", accent: "teal", radius: "round" }, sections: [s] });
    expect(issues.some((i) => i.level === "error")).toBe(true);
  });

  it("passes for the default home page and every starter template", () => {
    expect(checkDoc(defaultHomeDoc()).filter((i) => i.level === "error")).toEqual([]);
    for (const t of STARTER_TEMPLATES) {
      if (t.id === "blank") continue;
      expect(checkDoc(t.build()).filter((i) => i.level === "error"), t.id).toEqual([]);
    }
  });
});

describe("helpers", () => {
  it("every section type can be created", () => {
    for (const d of SECTION_DEFS) expect(createSection(d.type)?.type).toBe(d.type);
  });

  it("schedules sections by start and end", () => {
    const s = createSection("announcement")!;
    const now = new Date("2026-12-19T10:00:00Z");
    s.visibility.startAt = "2026-12-20T00:00:00Z";
    expect(isSectionLive(s, now)).toBe(false);
    s.visibility.startAt = null;
    s.visibility.endAt = "2026-12-18T00:00:00Z";
    expect(isSectionLive(s, now)).toBe(false);
    s.visibility.endAt = null;
    expect(isSectionLive(s, now)).toBe(true);
  });

  it("falls back to English text", () => {
    expect(pickText({ en: "Hello", hi: "" }, "hi")).toBe("Hello");
    expect(pickText({ en: "Hello", hi: "नमस्ते" }, "hi")).toBe("नमस्ते");
  });
});

describe("preview tokens", () => {
  it("verifies for the same page only and expires", () => {
    const now = Date.UTC(2026, 11, 19);
    const tok = createPreviewToken("about", "s3cret", now);
    expect(verifyPreviewToken("about", tok, "s3cret", now + 1000)).toBe(true);
    expect(verifyPreviewToken("other", tok, "s3cret", now)).toBe(false);
    expect(verifyPreviewToken("about", tok, "wrong", now)).toBe(false);
    expect(verifyPreviewToken("about", tok, "s3cret", now + 8 * 24 * 3600_000)).toBe(false);
    expect(verifyPreviewToken("about", "garbage", "s3cret", now)).toBe(false);
  });
});

import { fillTemplateVars, sanitizeRichHtml } from "../page-builder-extras";
import { cityTemplateDoc } from "./templates";

describe("sanitizeRichHtml", () => {
  it("removes scripts, handlers and javascript links but keeps formatting", () => {
    const out = sanitizeRichHtml(
      '<h2 onclick="x()">Hi</h2><script>alert(1)</script><a href="javascript:alert(1)">x</a><a href="/search" target="_blank">ok</a><img src="/api/v1/cms/images/a.webp" alt="a" onerror="x()"><img src="http://evil/x.png">',
    );
    expect(out).toContain("<h2>Hi</h2>");
    expect(out).not.toMatch(/script|onclick|onerror|javascript|evil/);
    expect(out).toContain('rel="noopener noreferrer"');
    expect(out).toContain('src="/api/v1/cms/images/a.webp"');
  });
});

describe("city template", () => {
  it("fills {city} and {speciality} safely", () => {
    const doc = fillTemplateVars(cityTemplateDoc(), { city: 'Pune "West"', speciality: "Dermatology" });
    const json = JSON.stringify(doc);
    expect(json).not.toContain("{city}");
    expect(json).toContain("Dermatology");
    expect(doc.sections[0]!.props.eyebrow).toEqual({ en: 'Dermatology in Pune "West"' });
  });
});

import { aggregateCmsEvents, pickVariant } from "../page-builder-insights";

describe("section analytics", () => {
  it("counts one view per section and caps clicks, dropping unknown ids", () => {
    const allowed = new Set(["__page", "s_1", "s_2"]);
    const out = aggregateCmsEvents(
      [
        { sectionId: "__page", kind: "view" },
        { sectionId: "s_1", kind: "view" },
        { sectionId: "s_1", kind: "view" },
        ...Array.from({ length: 9 }, () => ({ sectionId: "s_2", kind: "click" })),
        { sectionId: "nope", kind: "view" },
        { sectionId: "s_1", kind: "hover" },
        "junk",
      ],
      allowed,
    );
    expect(out.get("s_1")).toEqual({ views: 1, clicks: 0 });
    expect(out.get("s_2")).toEqual({ views: 0, clicks: 5 });
    expect(out.has("nope")).toBe(false);
    expect(out.get("__page")?.views).toBe(1);
  });

  it("keeps a visitor's variant and splits new visitors", () => {
    expect(pickVariant("b", 0)).toBe("b");
    expect(pickVariant(undefined, 30, 0.1)).toBe("b");
    expect(pickVariant(undefined, 30, 0.5)).toBe("a");
    expect(pickVariant("x", 100, 0.99)).toBe("b");
  });
});

import { addMissingHomeSections, applyHomePhotos, defaultHomeDoc as homeDoc, missingHomeSections } from "./templates";

describe("addMissingHomeSections", () => {
  it("adds nothing to the current default home page", () => {
    const doc = homeDoc();
    expect(missingHomeSections(doc)).toEqual([]);
    expect(addMissingHomeSections(doc)).toBe(doc);
  });

  it("puts each missing section after the one it follows by default and keeps the rest", () => {
    const full = homeDoc();
    const old = { ...full, sections: full.sections.filter((s) => !["medicalBand", "motionCards", "slider"].includes(s.type)) };
    const before = old.sections.map((s) => s.id);
    const next = addMissingHomeSections(old);
    const types = next.sections.map((s) => s.type);
    expect(missingHomeSections(next)).toEqual([]);
    expect(types[types.indexOf("medicalBand") - 1]).toBe("specialityGrid");
    expect(types[types.indexOf("motionCards") - 1]).toBe("careJourney");
    expect(types[types.indexOf("slider") - 1]).toBe("motionCards");
    expect(next.sections.filter((s) => before.includes(s.id)).map((s) => s.id)).toEqual(before);
  });

  it("falls back to just after the hero when no neighbour is on the page", () => {
    const full = homeDoc();
    const hero = full.sections.find((s) => s.type === "hero")!;
    const next = addMissingHomeSections({ ...full, sections: [hero] });
    expect(next.sections[0]!.id).toBe(hero.id);
    expect(next.sections.length).toBe(6);
  });
});

describe("applyHomePhotos", () => {
  it("has nothing to add to the default home page, which already has the photos", () => {
    const doc = homeDoc();
    expect(doc.sections[0]!.props.variant).toBe("scene");
    expect(applyHomePhotos(doc)).toBe(doc);
    expect(normalizeDoc(doc).sections[0]!.props.variant).toBe("scene");
  });

  it("changes the hero layout and starter slides, and keeps words, own pictures and order", () => {
    const old = structuredClone(homeDoc());
    const hero = old.sections.find((s) => s.type === "hero")!;
    hero.props.variant = "care";
    hero.props.headline = { en: "My own words" };
    const slides = old.sections.find((s) => s.type === "slider")!.props.slides as Array<Record<string, unknown>>;
    for (const s of slides) delete s.image;
    const own = { url: "/api/v1/cms/images/mine.webp", alt: "Mine" };
    slides[1]!.image = own;
    slides[2]!.cta = { label: { en: "Go" }, href: "/somewhere" };

    const next = applyHomePhotos(old);
    expect(next.sections.map((s) => s.id)).toEqual(old.sections.map((s) => s.id));
    expect(next.sections[0]!.props).toMatchObject({ variant: "scene", headline: { en: "My own words" } });
    const after = next.sections.find((s) => s.type === "slider")!.props.slides as Array<Record<string, unknown>>;
    expect(after[0]!.image).toMatchObject({ url: "/cms/slide-video-visit.webp" });
    expect(after[1]!.image).toEqual(own);
    expect(after[2]!.image).toBeUndefined();
    expect(applyHomePhotos(next)).toBe(next);
  });

  it("leaves a hero with the admin's own photo or video alone", () => {
    for (const variant of ["split", "video"]) {
      const doc = structuredClone(homeDoc());
      doc.sections[0]!.props.variant = variant;
      expect(applyHomePhotos(doc)).toBe(doc);
    }
  });

  it("gives a hero saved before the moving icons the starter ones, and keeps an emptied list empty", () => {
    const names = (doc: ReturnType<typeof normalizeDoc>) =>
      (doc.sections[0]!.props.sceneObjects as Array<{ object: string; image: unknown }>).map((o) => o.object);
    const doc = homeDoc();
    expect(names(doc)).toEqual(["heart", "lungs", "stethoscope", "pills"]);
    const hero = doc.sections[0]!;
    const { sceneObjects: _gone, ...older } = hero.props;
    expect(names(normalizeDoc({ ...doc, sections: [{ ...hero, props: older }] }))).toEqual(["heart", "lungs", "stethoscope", "pills"]);
    expect(names(normalizeDoc({ ...doc, sections: [{ ...hero, props: { ...older, sceneObjects: [] } }] }))).toEqual([]);
    expect(names(normalizeDoc({ ...doc, sections: [{ ...hero, props: { ...older, sceneObjects: [{ object: "../x" }] } }] }))).toEqual(["heart"]);
  });
});
