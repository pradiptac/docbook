import { ImageResponse } from "next/og";
import { prisma } from "@docbook/database";
import {
  buildDoctorPromoPayload,
  getPublicDoctorBySlug,
  listDoctorReviews,
} from "@docbook/business-logic";
import { renderDoctorPromoJsx } from "@/lib/doctor-promo-image";
import { loadPlatformBranding } from "@/lib/platform-branding";

export const alt = "Doctor profile";
export const size = { width: 1200, height: 627 };
export const contentType = "image/png";

type Props = { params: Promise<{ slug: string }> };

export default async function Image({ params }: Props) {
  const { slug } = await params;
  const branding = await loadPlatformBranding();
  const brandName = branding.platformName || "Docbook";
  const doctor = await getPublicDoctorBySlug(prisma, slug);
  if (!doctor) {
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

  const reviews = await listDoctorReviews(prisma, slug);
  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "https://docbook.in";
  const payload = buildDoctorPromoPayload({
    slug: doctor.slug,
    displayName: doctor.displayName,
    specialities: doctor.specialities.map((s) => ({ name: s.speciality.name })),
    locations: doctor.locations.map((l) => ({
      name: l.name,
      city: l.city,
      state: l.state,
      addressLine1: l.addressLine1,
      addressLine2: l.addressLine2,
    })),
    yearsExperience: doctor.yearsExperience,
    consultationFeePaise: doctor.consultationFeePaise,
    languages: doctor.languages,
    offersTelemedicine: doctor.offersTelemedicine,
    averageRating: reviews.averageRating,
    reviewCount: reviews.count,
    nextAvailableAt: null,
    appOrigin: origin,
  });

  return new ImageResponse(
    renderDoctorPromoJsx("t10", payload, size, brandName),
    size,
  );
}
