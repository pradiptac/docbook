import { describe, expect, it } from "vitest";
import {
  citySpecialityFaqs,
  citySpecialityIntro,
  citySpecialityMetaDescription,
  feeRange,
  listWords,
  specialistWord,
  topLanguages,
  type CitySpecialityFacts,
} from "./city-speciality";

const base: CitySpecialityFacts = {
  city: "Pune",
  speciality: "Dermatology",
  platformName: "Docbook",
  doctorCount: 12,
  fee: { minPaise: 40000, medianPaise: 70000, maxPaise: 150000, count: 10 },
  videoCount: 5,
  languages: ["English", "Hindi", "Marathi"],
};

describe("feeRange", () => {
  it("ignores missing and zero fees", () => {
    expect(feeRange([null, 0, undefined])).toBeNull();
  });
  it("gives min, median and max", () => {
    expect(feeRange([50000, 30000, 90000])).toEqual({ minPaise: 30000, medianPaise: 50000, maxPaise: 90000, count: 3 });
    expect(feeRange([30000, 50000, 70000, 90000, null])?.medianPaise).toBe(60000);
  });
});

describe("words", () => {
  it("names specialists", () => {
    expect(specialistWord("Dermatology", 1)).toBe("dermatologist");
    expect(specialistWord("Dermatology", 3)).toBe("dermatologists");
    expect(specialistWord("Ayurveda", 2)).toBe("Ayurveda doctors");
  });
  it("joins lists", () => {
    expect(listWords(["A"])).toBe("A");
    expect(listWords(["A", "B", "C"])).toBe("A, B and C");
  });
  it("orders languages by doctors", () => {
    expect(topLanguages([["Hindi", "English"], ["english"], ["Marathi", "English", "hindi"]])).toEqual(["English", "Hindi", "Marathi"]);
    expect(topLanguages([["en", "hi"], ["English"]])).toEqual(["English", "Hindi"]);
  });
});

describe("intro", () => {
  it("uses the live numbers", () => {
    const t = citySpecialityIntro(base);
    expect(t).toContain("Pune has 12 verified dermatologists on Docbook.");
    expect(t).toContain("from ₹400 to ₹1,500, with a typical fee of ₹700");
    expect(t).toContain("5 of them offer video visits.");
    expect(t).toContain("English, Hindi and Marathi");
  });
  it("leaves out sentences without data", () => {
    const t = citySpecialityIntro({ ...base, fee: null, videoCount: 0, languages: [] });
    expect(t).toBe("Pune has 12 verified dermatologists on Docbook.");
    expect(citySpecialityIntro({ ...base, doctorCount: 0 })).toBe("");
  });
});

describe("faqs", () => {
  it("builds 5–6 questions", () => {
    const f = citySpecialityFaqs(base);
    expect(f.length).toBe(6);
    expect(f[0]!.question).toBe("How much does a dermatologist cost in Pune?");
    expect(f.some((q) => q.question === "Can I see a dermatologist online?")).toBe(true);
  });
  it("skips the fee and language questions without data", () => {
    const f = citySpecialityFaqs({ ...base, fee: null, languages: [], videoCount: 0 });
    expect(f.some((q) => q.question.startsWith("How much"))).toBe(false);
    expect(f.some((q) => q.question.startsWith("Which languages"))).toBe(false);
    expect(f.find((q) => q.question.includes("online"))!.answer).toContain("None of the dermatologists");
  });
  it("uses an before vowels", () => {
    expect(citySpecialityFaqs({ ...base, speciality: "ENT" })[0]!.question).toBe("How much does an ENT doctor cost in Pune?");
    expect(citySpecialityFaqs({ ...base, speciality: "Urology" })[0]!.question).toBe("How much does a urologist cost in Pune?");
  });
});

describe("meta description", () => {
  it("adds counts", () => {
    expect(citySpecialityMetaDescription(base)).toBe(
      "Compare 12 verified dermatologists in Pune, fees ₹400–₹1,500, 5 offer video visits. Book online on Docbook.",
    );
  });
});
