import { describe, expect, it } from "vitest";
import { breadcrumbJsonLd, healthArticleJsonLd, jsonLdHtml, physicianJsonLd, qaPageJsonLd } from "./structured-data";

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


describe("content structured data", () => {
  it("builds a QAPage that names the asker only by first name or Anonymous", () => {
    const qa = qaPageJsonLd({
      path: "/questions/fever-abc123",
      title: "Fever for 3 days",
      text: "Temperature 101F",
      askerName: null,
      createdAt: "2026-12-01T00:00:00.000Z",
      answers: [{ text: "Drink fluids.", createdAt: "2026-12-02T00:00:00.000Z", doctorName: "Dr A", doctorPath: "/doctor/a", anchor: "answer-1" }],
    });
    expect(qa["@type"]).toBe("QAPage");
    const main = qa.mainEntity as Record<string, unknown>;
    expect(main.answerCount).toBe(1);
    expect(main.author).toEqual({ "@type": "Person", name: "Anonymous" });
    expect(JSON.stringify(qa)).toContain("/doctor/a");
  });

  it("marks reviewed articles with reviewedBy", () => {
    const a = healthArticleJsonLd({
      path: "/health/heart",
      title: "Heart health",
      description: "Habits",
      publishedAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-02T00:00:00.000Z",
      authorName: "Dr A",
      authorPath: "/doctor/a",
      reviewerName: "Dr B",
      reviewerPath: "/doctor/b",
      publisherName: "Docbook",
    });
    expect(a["@type"]).toEqual(["MedicalWebPage", "Article"]);
    expect((a.reviewedBy as Record<string, unknown>).name).toBe("Dr B");
  });
});
