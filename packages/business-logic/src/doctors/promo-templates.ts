export const PROMO_TEMPLATE_IDS = [
  "t01",
  "t02",
  "t03",
  "t04",
  "t05",
  "t06",
  "t07",
  "t08",
  "t09",
  "t10",
] as const;

export type PromoTemplateId = (typeof PROMO_TEMPLATE_IDS)[number];

export type PromoTemplateDef = {
  id: PromoTemplateId;
  name: string;
  description: string;
  width: number;
  height: number;
  aspectLabel: string;
};

export const PROMO_TEMPLATES: PromoTemplateDef[] = [
  {
    id: "t01",
    name: "New patient open",
    description: "Portrait-style invite to book with the doctor.",
    width: 1080,
    height: 1080,
    aspectLabel: "1:1",
  },
  {
    id: "t02",
    name: "This week slots",
    description: "Highlight next available appointment.",
    width: 1080,
    height: 1080,
    aspectLabel: "1:1",
  },
  {
    id: "t03",
    name: "Specialty spotlight",
    description: "Speciality-forward portrait post.",
    width: 1080,
    height: 1350,
    aspectLabel: "4:5",
  },
  {
    id: "t04",
    name: "Fee clarity",
    description: "Consultation fee and languages at a glance.",
    width: 1080,
    height: 1080,
    aspectLabel: "1:1",
  },
  {
    id: "t05",
    name: "Telemedicine day",
    description: "Story format for video consults.",
    width: 1080,
    height: 1920,
    aspectLabel: "9:16",
  },
  {
    id: "t06",
    name: "Clinic address",
    description: "Chamber location for local patients.",
    width: 1080,
    height: 1080,
    aspectLabel: "1:1",
  },
  {
    id: "t07",
    name: "Review highlight",
    description: "Star rating and short social proof.",
    width: 1080,
    height: 1080,
    aspectLabel: "1:1",
  },
  {
    id: "t08",
    name: "Seasonal greeting",
    description: "Warm seasonal story with booking CTA.",
    width: 1080,
    height: 1920,
    aspectLabel: "9:16",
  },
  {
    id: "t09",
    name: "Follow-up reminder",
    description: "Soft prompt for returning patients.",
    width: 1080,
    height: 1080,
    aspectLabel: "1:1",
  },
  {
    id: "t10",
    name: "Link share banner",
    description: "Open Graph / LinkedIn / X link preview.",
    width: 1200,
    height: 627,
    aspectLabel: "1.91:1",
  },
];

export function isPromoTemplateId(value: string): value is PromoTemplateId {
  return (PROMO_TEMPLATE_IDS as readonly string[]).includes(value);
}

export function getPromoTemplate(id: string): PromoTemplateDef | null {
  if (!isPromoTemplateId(id)) return null;
  return PROMO_TEMPLATES.find((t) => t.id === id) ?? null;
}

export type DoctorPromoPayload = {
  slug: string;
  displayName: string;
  speciality: string;
  city: string;
  state: string;
  yearsExperience: number | null;
  consultationFeePaise: number | null;
  languages: string[];
  offersTelemedicine: boolean;
  locationName: string | null;
  addressLine: string | null;
  averageRating: number | null;
  reviewCount: number;
  nextAvailableLabel: string | null;
  bookingUrl: string;
  profileUrl: string;
};

export function formatFeeInr(paise: number | null): string {
  if (paise == null || paise <= 0) return "Fee on request";
  return `₹${Math.round(paise / 100)}`;
}

export function buildDoctorPromoPayload(input: {
  slug: string;
  displayName: string | null;
  specialities: Array<{ name: string }>;
  locations: Array<{
    name: string;
    city: string;
    state: string;
    addressLine1: string;
    addressLine2: string | null;
  }>;
  yearsExperience: number | null;
  consultationFeePaise: number | null;
  languages: string[];
  offersTelemedicine: boolean;
  averageRating: number | null;
  reviewCount: number;
  nextAvailableAt: string | null;
  appOrigin: string;
}): DoctorPromoPayload {
  const origin = input.appOrigin.replace(/\/$/, "");
  const primary = input.locations[0] ?? null;
  const nextLabel = input.nextAvailableAt
    ? new Date(input.nextAvailableAt).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return {
    slug: input.slug,
    displayName: input.displayName?.trim() || "Doctor",
    speciality: input.specialities[0]?.name || "Physician",
    city: primary?.city || "India",
    state: primary?.state || "",
    yearsExperience: input.yearsExperience,
    consultationFeePaise: input.consultationFeePaise,
    languages: input.languages,
    offersTelemedicine: input.offersTelemedicine,
    locationName: primary?.name ?? null,
    addressLine: primary
      ? [primary.addressLine1, primary.addressLine2, primary.city, primary.state]
          .filter(Boolean)
          .join(", ")
      : null,
    averageRating: input.averageRating,
    reviewCount: input.reviewCount,
    nextAvailableLabel: nextLabel,
    bookingUrl: `${origin}/book/${input.slug}?utm_source=promo`,
    profileUrl: `${origin}/doctor/${input.slug}?utm_source=promo`,
  };
}
