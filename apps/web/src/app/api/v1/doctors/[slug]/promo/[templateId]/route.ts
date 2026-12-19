import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { oldSlugResponse } from "@/lib/slug-redirect";
import {
  buildDoctorPromoPayload,
  findNextAvailableSlot,
  getPromoTemplate,
  getPublicDoctorBySlug,
  isPromoTemplateId,
  listDoctorReviews,
} from "@docbook/business-logic";
import { renderDoctorPromoJsx } from "@/lib/doctor-promo-image";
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

  const doctor = await getPublicDoctorBySlug(prisma, slug);
  if (!doctor) {
    const moved = await oldSlugResponse(request, "doctor", slug);
    if (moved) return moved;
  }
  if (!doctor) {
    return Response.json(
      { code: "DOCTOR_NOT_FOUND", message: "Doctor not found." },
      { status: 404 },
    );
  }

  const reviews = await listDoctorReviews(prisma, slug);
  let nextAvailableAt: string | null = null;
  try {
    nextAvailableAt = await findNextAvailableSlot(prisma, doctor);
  } catch {
    nextAvailableAt = null;
  }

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
    nextAvailableAt,
    appOrigin: appOrigin(request),
  });

  const branding = await loadPlatformBranding();
  const jsx = renderDoctorPromoJsx(
    templateId,
    payload,
    {
      width: def.width,
      height: def.height,
    },
    branding.platformName,
  );

  return new ImageResponse(jsx, {
    width: def.width,
    height: def.height,
    headers: {
      "Cache-Control": "public, max-age=300, s-maxage=600",
    },
  });
}
