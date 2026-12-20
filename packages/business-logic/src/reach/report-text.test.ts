import { describe, expect, it } from "vitest";
import { LOCALES } from "@docbook/i18n";
import { reachReportText, type ReachReportFigures } from "./report";
import { wellnessReminderText } from "../wellness/reminders";

const figures: ReachReportFigures = {
  name: "Dr Asha",
  month: "2026-11",
  sponsored: { impressions: 12500, clicks: 40 },
  featured: { impressions: 300, clicks: 2 },
  campaigns: [
    { name: "Starter", delivered: 1000, purchased: 1000, finished: true },
    { name: "Growth", delivered: 250, purchased: 5000, finished: false },
  ],
  link: "https://app.example.test/doctor/reach",
};

describe("reach report text", () => {
  it("is English by default and for unknown locales", () => {
    for (const pref of [null, undefined, "fr"]) {
      const r = reachReportText(figures, pref);
      expect(r.subject).toBe("Your listing reach for November 2026");
      expect(r.text).toContain("Hello Dr Asha,");
      expect(r.text).toContain("- Sponsored: 12,500 views, 40 profile visits");
      expect(r.text).toContain("- Starter: 1,000 of 1,000 views delivered (finished)");
      expect(r.text).toContain("- Growth: 250 of 5,000 views delivered");
      expect(r.text).toContain("See more: https://app.example.test/doctor/reach");
      expect(r.inboxBody).toBe("12,800 views, 42 profile visits.");
    }
  });

  it("follows the doctor's preferred language", () => {
    const r = reachReportText(figures, "hi");
    expect(r.text).toContain("नमस्ते Dr Asha,");
    expect(r.text).toContain("स्पॉन्सर्ड: 12,500 व्यू, 40 प्रोफ़ाइल विज़िट");
    expect(r.subject).toContain("2026");
    expect(r.subject).not.toContain("Your listing reach");
  });

  it("has text in every locale with all figures filled in", () => {
    const english = reachReportText(figures, "en");
    for (const locale of LOCALES) {
      const r = reachReportText(figures, locale);
      expect(r.text).not.toMatch(/\{\w+\}/);
      expect(r.inboxTitle).not.toMatch(/\{\w+\}/);
      expect(r.text).toContain("12,500");
      if (locale !== "en") expect(r.text).not.toBe(english.text);
    }
  });
});

describe("wellness reminder text", () => {
  it("is localized with an English fallback", () => {
    expect(wellnessReminderText("water", null).title).toBe("Time for a glass of water");
    expect(wellnessReminderText("water", "xx").title).toBe("Time for a glass of water");
    expect(wellnessReminderText("checkup", "ta").href).toBe("/search");
    for (const locale of LOCALES) {
      for (const kind of ["water", "move", "checkup"] as const) {
        const text = wellnessReminderText(kind, locale);
        expect(text.title.length).toBeGreaterThan(0);
        if (locale !== "en") expect(text.title).not.toBe(wellnessReminderText(kind, "en").title);
      }
    }
    expect(wellnessReminderText("move", "hi").body).toBe("खड़े हों, कंधे घुमाएँ और दो मिनट टहलें।");
  });
});
