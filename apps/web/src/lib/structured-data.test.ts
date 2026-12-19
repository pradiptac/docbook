import { describe, expect, it } from "vitest";
import { breadcrumbJsonLd, jsonLdHtml, physicianJsonLd } from "./structured-data";

describe("structured data", () => {
  it("escapes < so text cannot close the script tag", () => {
    expect(jsonLdHtml({ name: "</script><b>" })).toBe('{"name":"\\u003c/script>\\u003cb>"}');
  });

  it("adds a rating only when there are reviews", () => {
    const base = { name: "Dr A", path: "/doctor/a", specialities: ["Dentistry"], reviewCount: 0, averageRating: 4.5 };
    expect(physicianJsonLd(base)[0]).not.toHaveProperty("aggregateRating");
    const rated = physicianJsonLd({ ...base, reviewCount: 12, feePaise: 50000 })[0]!;
    expect(rated.aggregateRating).toMatchObject({ ratingValue: 4.5, reviewCount: 12 });
    expect(rated.priceRange).toBe("₹500");
  });

  it("adds an FAQ page when the doctor wrote questions", () => {
    const out = physicianJsonLd({
      name: "Dr A",
      path: "/doctor/a",
      specialities: [],
      reviewCount: 0,
      faqs: [{ question: "Do you see children?", answer: "Yes, from age five." }],
    });
    expect(out).toHaveLength(2);
    expect(out[1]?.["@type"]).toBe("FAQPage");
  });

  it("numbers breadcrumb items from 1", () => {
    const b = breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Cities", path: "/cities" },
    ]);
    expect((b.itemListElement as Array<{ position: number }>).map((i) => i.position)).toEqual([1, 2]);
  });
});
