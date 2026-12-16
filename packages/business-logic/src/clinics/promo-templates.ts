import {
  PROMO_TEMPLATES,
  type PromoTemplateDef,
  type PromoTemplateId,
  getPromoTemplate,
  isPromoTemplateId,
} from "../doctors/promo-templates";

export {
  PROMO_TEMPLATES,
  getPromoTemplate,
  isPromoTemplateId,
  type PromoTemplateDef,
  type PromoTemplateId,
};

export type ClinicPromoPayload = {
  slug: string;
  name: string;
  city: string;
  state: string;
  branchCount: number;
  doctorCount: number;
  primaryBranchName: string | null;
  addressLine: string | null;
  averageRating: number | null;
  reviewCount: number;
  contactPhone: string | null;
  profileUrl: string;
  doctorsLabel: string;
};

export function buildClinicPromoPayload(input: {
  slug: string;
  name: string;
  branches: Array<{
    name: string;
    city: string;
    state: string;
    addressLine1: string;
    addressLine2: string | null;
    isPrimary: boolean;
    isActive: boolean;
  }>;
  doctorCount: number;
  averageRating: number | null;
  reviewCount: number;
  contactPhone: string | null;
  appOrigin: string;
}): ClinicPromoPayload {
  const origin = input.appOrigin.replace(/\/$/, "");
  const active = input.branches.filter((b) => b.isActive);
  const primary =
    active.find((b) => b.isPrimary) ?? active[0] ?? null;

  return {
    slug: input.slug,
    name: input.name.trim() || "Clinic",
    city: primary?.city || "India",
    state: primary?.state || "",
    branchCount: active.length,
    doctorCount: input.doctorCount,
    primaryBranchName: primary?.name ?? null,
    addressLine: primary
      ? [primary.addressLine1, primary.addressLine2, primary.city, primary.state]
          .filter(Boolean)
          .join(", ")
      : null,
    averageRating: input.averageRating,
    reviewCount: input.reviewCount,
    contactPhone: input.contactPhone,
    profileUrl: `${origin}/clinic/${input.slug}?utm_source=promo`,
    doctorsLabel:
      input.doctorCount === 1
        ? "1 doctor"
        : `${input.doctorCount} doctors`,
  };
}
