import { ImageResponse } from "next/og";
import { prisma } from "@docbook/database";
import {
  buildClinicPromoPayload,
  getPublicClinicBySlug,
  listClinicBookableDoctors,
  listClinicReviews,
} from "@docbook/business-logic";
import { renderClinicPromoJsx } from "@/lib/clinic-promo-image";
import { loadPlatformBranding } from "@/lib/platform-branding";

export const alt = "Clinic profile";
export const size = { width: 1200, height: 627 };
export const contentType = "image/png";

type Props = { params: Promise<{ slug: string }> };

export default async function Image({ params }: Props) {
  const { slug } = await params;
  const branding = await loadPlatformBranding();
  const brandName = branding.platformName || "Docbook";
  const clinic = await getPublicClinicBySlug(prisma, slug);
  if (!clinic) {
    return new ImageResponse(
      (
        <div
          style={{
            width: 1200,
            height: 627,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#0B4F54",
            color: "white",
            fontSize: 64,
            fontFamily: "Georgia, serif",
          }}
        >
          {brandName}
        </div>
      ),
      size,
    );
  }

  const [reviews, bookable] = await Promise.all([
    listClinicReviews(prisma, slug),
    listClinicBookableDoctors(prisma, slug),
  ]);
  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "https://docbook.in";

  const payload = buildClinicPromoPayload({
    slug: clinic.slug,
    name: clinic.name,
    branches: clinic.branches.map((b) => ({
      name: b.name,
      city: b.city,
      state: b.state,
      addressLine1: b.addressLine1,
      addressLine2: b.addressLine2,
      isPrimary: b.isPrimary,
      isActive: b.isActive,
    })),
    doctorCount: bookable.length,
    averageRating: reviews.averageRating,
    reviewCount: reviews.count,
    contactPhone: clinic.contactPhone,
    appOrigin: origin,
  });

  return new ImageResponse(
    renderClinicPromoJsx("t10", payload, size, brandName),
    size,
  );
}
