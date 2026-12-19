import { describe, expect, it } from "vitest";
import { HEALTH_CONCERNS } from "@docbook/database/health-concerns";
import {
  matchHealthConcern,
  normalizeConcernText,
  specialistNoun,
  type ConcernLike,
} from "./health-concerns";

const concerns: ConcernLike[] = HEALTH_CONCERNS.map((c, i) => ({
  slug: c.slug,
  name: c.name,
  hindiName: c.hindiName,
  kind: c.kind,
  keywords: c.keywords,
  sortOrder: i,
  speciality: { slug: c.speciality, name: c.speciality },
}));

const match = (text: string) => matchHealthConcern(text, concerns)?.slug ?? null;
const speciality = (text: string) => matchHealthConcern(text, concerns)?.speciality.slug ?? null;

describe("problem and body-area matching", () => {
  it("maps English symptoms to a speciality, any case", () => {
    expect(match("Tooth pain")).toBe("tooth-pain");
    expect(speciality("TOOTHACHE since 2 days")).toBe("dentistry");
    expect(speciality("lower back pain")).toBe("orthopedics");
    expect(speciality("Itching on arms")).toBe("dermatology");
  });

  it("understands Hinglish spellings", () => {
    expect(match("daant dard")).toBe("tooth-pain");
    expect(match("Dant Dard ho raha hai")).toBe("tooth-pain");
    expect(match("bukhar")).toBe("fever");
    expect(speciality("bachche ko bukhar")).toBe("pediatrics");
    expect(speciality("pet me dard")).toBe("gastroenterology");
    expect(speciality("kamar dard")).toBe("orthopedics");
    expect(speciality("sar dard")).toBe("neurology");
  });

  it("understands Hindi script", () => {
    expect(match("बुखार")).toBe("fever");
    expect(speciality("दांत दर्द")).toBe("dentistry");
  });

  it("prefers the longest phrase, then problems over body areas", () => {
    // "child" alone is a body area; "child fever" is the more specific problem.
    expect(match("child fever")).toBe("child-fever");
    expect(match("teeth")).toBe("teeth-and-gums");
    expect(match("teeth pain")).toBe("tooth-pain");
  });

  it("matches whole words only, with simple plurals", () => {
    expect(match("pimple")).toBe("acne");
    expect(match("Dr Dilip Rao")).toBeNull();
    expect(match("dentalcare")).toBeNull();
    expect(match("")).toBeNull();
    expect(match("dard")).toBeNull();
  });

  it("normalises punctuation and apostrophes", () => {
    expect(normalizeConcernText("Women's  health!")).toBe("womens health");
    expect(match("women's health")).toBe("womens-health");
  });

  it("every seeded concern points at a speciality and has keywords", () => {
    expect(HEALTH_CONCERNS.length).toBeGreaterThanOrEqual(30);
    for (const c of HEALTH_CONCERNS) {
      expect(c.speciality).toMatch(/^[a-z-]+$/);
      expect(c.keywords.length).toBeGreaterThan(0);
      expect(match(c.name)).not.toBeNull();
    }
    expect(new Set(HEALTH_CONCERNS.map((c) => c.slug)).size).toBe(HEALTH_CONCERNS.length);
  });

  it("names the doctors of a speciality calmly", () => {
    expect(specialistNoun("dentistry", "Dentistry")).toBe("dentists");
    expect(specialistNoun("rheumatology", "Rheumatology")).toBe("Rheumatology doctors");
  });
});
