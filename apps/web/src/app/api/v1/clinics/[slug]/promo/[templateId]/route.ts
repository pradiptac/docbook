import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { oldSlugResponse } from "@/lib/slug-redirect";
import {
  buildClinicPromoPayload,
  getPromoTemplate,
  getPublicClinicBySlug,
  isPromoTemplateId,
  listClinicBookableDoctors,
  listClinicReviews,
} from "@docbook/business-logic";
import { renderClinicPromoJsx } from "@/lib/clinic-promo-image";
import { loadPlatformBranding } from "@/lib/platform-branding";

type Params = { params: Promise<{ slug: string; templateId: string }> };

function appOrigin(request: Request): string {
  const env = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (env) return env;
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

export async function GET(request: Request, { params }: Params) {
  await connection();
  const { slug, templateId } = await params;
  if (!isPromoTemplateId(templateId)) {
    return Response.json(
      { code: "TEMPLATE_NOT_FOUND", message: "Unknown promo template." },
      { status: 404 },
    );
  }
  const def = getPromoTemplate(templateId);
  if (!def) {
    return Response.json(
      { code: "TEMPLATE_NOT_FOUND", message: "Unknown promo template." },
      { status: 404 },
    );
  }

  const clinic = await getPublicClinicBySlug(prisma, slug);
  if (!clinic) {
    const moved = await oldSlugResponse(request, "clinic", slug);
    if (moved) return moved;
  }
  if (!clinic) {
    return Response.json(
      { code: "CLINIC_NOT_FOUND", message: "Clinic not found." },
      { status: 404 },
    );
  }

  const [reviews, bookable] = await Promise.all([
    listClinicReviews(prisma, slug),
    listClinicBookableDoctors(prisma, slug),
  ]);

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
    appOrigin: appOrigin(request),
  });

  const branding = await loadPlatformBranding();
  return new ImageResponse(
    renderClinicPromoJsx(
      templateId,
      payload,
      {
        width: def.width,
        height: def.height,
      },
      branding.platformName,
    ),
    {
      width: def.width,
      height: def.height,
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=600",
      },
    },
  );
}
