import { describe, expect, it } from "vitest";
import { buildClinicPromoPayload } from "./promo-templates";

describe("clinic promo payload", () => {
  it("builds profile url and branch summary", () => {
    const payload = buildClinicPromoPayload({
      slug: "sunrise-care",
      name: "Sunrise Care",
      branches: [
        {
          name: "Main",
          city: "Bengaluru",
          state: "KA",
          addressLine1: "MG Road",
          addressLine2: null,
          isPrimary: true,
          isActive: true,
        },
      ],
      doctorCount: 3,
      averageRating: 4.6,
      reviewCount: 12,
      contactPhone: "+919999999999",
      appOrigin: "https://docbook.example",
    });
    expect(payload.profileUrl).toContain("/clinic/sunrise-care");
    expect(payload.doctorsLabel).toBe("3 doctors");
    expect(payload.city).toBe("Bengaluru");
  });
});
