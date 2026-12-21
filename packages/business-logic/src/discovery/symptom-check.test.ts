import { describe, expect, it } from "vitest";
import type { ConcernLike } from "./health-concerns";
import {
  checkSearchHref,
  evaluateRedFlags,
  filterConcerns,
  matchConcernText,
  recommendSpeciality,
  redFlagsFor,
} from "./symptom-check";

const SPECS = [
  { slug: "general-physician", name: "General Physician" },
  { slug: "pediatrics", name: "Pediatrics" },
  { slug: "dentistry", name: "Dentistry" },
  { slug: "dermatology", name: "Dermatology" },
  { slug: "orthopedics", name: "Orthopedics" },
];

function concern(slug: string, name: string, spec: string, keywords: string[] = [], hindiName: string | null = null): ConcernLike {
  return {
    slug,
    name,
    hindiName,
    kind: "PROBLEM",
    keywords,
    sortOrder: 0,
    speciality: SPECS.find((s) => s.slug === spec) ?? { slug: spec, name: spec },
  };
}

const FEVER = concern("fever", "Fever", "general-physician", ["bukhar", "temperature"], "बुखार");
const TOOTH = concern("tooth-pain", "Tooth pain", "dentistry", ["daant dard", "toothache"]);
const RASH = concern("skin-rash", "Skin rash", "dermatology", ["itching", "pimples"]);
const BACK = concern("back-pain", "Back pain", "orthopedics", ["kamar dard"]);
const ALL = [FEVER, TOOTH, RASH, BACK];

const base = { since: "2_to_7_days" as const, redFlags: {}, specialities: SPECS };

describe("red flags", () => {
  it("any yes stops the flow", () => {
    const r = recommendSpeciality({ ...base, concern: FEVER, who: "self", redFlags: { breathing: true } });
    expect(r.kind).toBe("urgent");
  });

  it("self-harm shows the helpline", () => {
    expect(evaluateRedFlags({ self_harm: true })).toMatchObject({ urgent: true, selfHarm: true });
    const r = recommendSpeciality({ ...base, concern: null, who: "self", redFlags: { self_harm: true, chest_pain: false } });
    expect(r).toMatchObject({ kind: "urgent", selfHarm: true });
  });

  it("all no continues", () => {
    expect(evaluateRedFlags({ chest_pain: false, fainting: false }).urgent).toBe(false);
    const r = recommendSpeciality({ ...base, concern: RASH, who: "self", redFlags: { chest_pain: false } });
    expect(r.kind).toBe("recommend");
  });

  it("asks about baby fever only for children", () => {
    expect(redFlagsFor("child").some((f) => f.id === "baby_fever")).toBe(true);
    expect(redFlagsFor("self").some((f) => f.id === "baby_fever")).toBe(false);
  });
});

describe("routing", () => {
  it("uses the concern's speciality for adults", () => {
    const r = recommendSpeciality({ ...base, concern: RASH, who: "self" });
    expect(r.kind === "recommend" && r.speciality.slug).toBe("dermatology");
  });

  it("routes children to paediatrics when it exists", () => {
    const r = recommendSpeciality({ ...base, concern: RASH, who: "child" });
    expect(r.kind === "recommend" && r.speciality.slug).toBe("pediatrics");
  });

  it("keeps dentists for children's tooth pain", () => {
    const r = recommendSpeciality({ ...base, concern: TOOTH, who: "child" });
    expect(r.kind === "recommend" && r.speciality.slug).toBe("dentistry");
  });

  it("falls back to the concern's speciality without paediatrics", () => {
    const r = recommendSpeciality({
      ...base,
      concern: RASH,
      who: "child",
      specialities: SPECS.filter((s) => s.slug !== "pediatrics"),
    });
    expect(r.kind === "recommend" && r.speciality.slug).toBe("dermatology");
  });

  it("sends older people with a general problem to a general physician", () => {
    const r = recommendSpeciality({ ...base, concern: FEVER, who: "elder" });
    expect(r.kind === "recommend" && r.speciality.slug).toBe("general-physician");
    if (r.kind === "recommend") expect(r.seeSoon).toBe(true);
  });

  it("keeps a specialist for older people with a specific problem", () => {
    const r = recommendSpeciality({ ...base, concern: BACK, who: "elder" });
    expect(r.kind === "recommend" && r.speciality.slug).toBe("orthopedics");
  });

  it("uses a general physician when nothing matched", () => {
    const r = recommendSpeciality({ ...base, concern: null, who: "self" });
    expect(r.kind === "recommend" && r.speciality.slug).toBe("general-physician");
  });

  it("mentions duration for long-lasting problems", () => {
    const r = recommendSpeciality({ ...base, concern: BACK, who: "self", since: "months" });
    expect(r.kind === "recommend" && r.reason).toMatch(/months/);
    if (r.kind === "recommend") expect(r.onlineOk).toBe(false);
  });
});

describe("keyword matching", () => {
  it("matches whole words and Hinglish keywords", () => {
    expect(matchConcernText("my daant dard is bad", ALL)?.slug).toBe("tooth-pain");
    expect(matchConcernText("बुखार", ALL)?.slug).toBe("fever");
  });

  it("matches partial words of 4+ letters", () => {
    expect(matchConcernText("itchy skin", ALL)?.slug).toBe("skin-rash");
    expect(matchConcernText("temperat", ALL)?.slug).toBe("fever");
  });

  it("returns null for unrelated text", () => {
    expect(matchConcernText("abc", ALL)).toBeNull();
    expect(matchConcernText("", ALL)).toBeNull();
  });

  it("filters the typeahead list", () => {
    expect(filterConcerns("dard", ALL).map((c) => c.slug)).toEqual(["tooth-pain", "back-pain"]);
    expect(filterConcerns("", ALL)).toHaveLength(4);
  });
});

describe("search link", () => {
  it("adds the city when known", () => {
    expect(checkSearchHref("dermatology", "Pune", "skin-rash")).toBe("/search?speciality=dermatology&concern=skin-rash&city=Pune");
    expect(checkSearchHref("dentistry", "  ")).toBe("/search?speciality=dentistry");
  });
});
