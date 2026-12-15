import { describe, expect, it } from "vitest";
import {
  PROMO_TEMPLATES,
  buildDoctorPromoPayload,
  formatFeeInr,
  getPromoTemplate,
  isPromoTemplateId,
} from "./promo-templates";

describe("promo templates", () => {
  it("registers exactly ten templates", () => {
    expect(PROMO_TEMPLATES).toHaveLength(10);
    expect(PROMO_TEMPLATES.every((t) => isPromoTemplateId(t.id))).toBe(true);
  });

  it("resolves known and unknown ids", () => {
    expect(getPromoTemplate("t10")?.width).toBe(1200);
    expect(getPromoTemplate("nope")).toBeNull();
  });

  it("formats fees and builds payload urls", () => {
    expect(formatFeeInr(150000)).toBe("₹1500");
    expect(formatFeeInr(null)).toBe("Fee on request");
    const payload = buildDoctorPromoPayload({
      slug: "dr-meera",
      displayName: "Dr Meera Shah",
      specialities: [{ name: "Dermatology" }],
      locations: [
        {
          name: "Skin Studio",
          city: "Pune",
          state: "MH",
          addressLine1: "FC Road",
          addressLine2: null,
        },
      ],
      yearsExperience: 12,
      consultationFeePaise: 80000,
      languages: ["English", "Marathi"],
      offersTelemedicine: true,
      averageRating: 4.8,
      reviewCount: 42,
      nextAvailableAt: "2026-12-16T04:30:00.000Z",
      appOrigin: "https://docbook.example/",
    });
    expect(payload.profileUrl).toBe(
      "https://docbook.example/doctor/dr-meera?utm_source=promo",
    );
    expect(payload.bookingUrl).toContain("/book/dr-meera");
    expect(payload.city).toBe("Pune");
  });
});
