import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  getDoctorByUserId,
  hasFeature,
} from "@docbook/business-logic";
import { brandingSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authz = await requireSessionUser(["DOCTOR", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const doctor = await getDoctorByUserId(prisma, authz.userId);
    if (!doctor) {
      return Response.json(
        { code: "NOT_FOUND", message: "Doctor profile not found." },
        { status: 404 },
      );
    }
    return Response.json(
      {
        branding: {
          brandPrimaryColor: doctor.brandPrimaryColor,
          brandAccentColor: doctor.brandAccentColor,
          hasPhoto: Boolean(doctor.photoObjectKey),
        },
      },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(request: Request) {
  await connection();
  const authz = await requireSessionUser(["DOCTOR", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const body = await request.json().catch(() => null);
  const parsed = brandingSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid branding payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const doctor = await getDoctorByUserId(prisma, authz.userId);
    if (!doctor) {
      return Response.json(
        { code: "NOT_FOUND", message: "Doctor profile not found." },
        { status: 404 },
      );
    }

    const allowed = await hasFeature(
      prisma,
      { kind: "doctor", doctorProfileId: doctor.id },
      "custom_branding",
    );
    if (!allowed) {
      return Response.json(
        {
          code: "PLAN_FEATURE_REQUIRED",
          message: "Custom branding requires a paid doctor plan.",
        },
        { status: 402 },
      );
    }

    const updated = await prisma.doctorProfile.update({
      where: { id: doctor.id },
      data: {
        brandPrimaryColor: parsed.data.brandPrimaryColor ?? null,
        brandAccentColor: parsed.data.brandAccentColor ?? null,
      },
    });

    return Response.json(
      {
        branding: {
          brandPrimaryColor: updated.brandPrimaryColor,
          brandAccentColor: updated.brandAccentColor,
          hasPhoto: Boolean(updated.photoObjectKey),
        },
      },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
