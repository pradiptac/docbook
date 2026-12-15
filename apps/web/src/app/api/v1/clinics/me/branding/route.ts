import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  hasFeature,
  requireOwnedClinic,
} from "@docbook/business-logic";
import { clinicBrandingSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authz = await requireSessionUser(["CLINIC_OWNER", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const clinic = await requireOwnedClinic(prisma, authz.userId);
    return Response.json(
      {
        branding: {
          brandPrimaryColor: clinic.brandPrimaryColor,
          brandAccentColor: clinic.brandAccentColor,
          logoObjectKey: clinic.logoObjectKey,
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
  const authz = await requireSessionUser(["CLINIC_OWNER", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const body = await request.json().catch(() => null);
  const parsed = clinicBrandingSchema.safeParse(body ?? {});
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
    const clinic = await requireOwnedClinic(prisma, authz.userId);
    const allowed = await hasFeature(
      prisma,
      { kind: "clinic", clinicId: clinic.id },
      "custom_branding",
    );
    if (!allowed) {
      return Response.json(
        {
          code: "PLAN_FEATURE_REQUIRED",
          message: "Custom branding requires a paid clinic plan.",
        },
        { status: 402 },
      );
    }

    const updated = await prisma.clinic.update({
      where: { id: clinic.id },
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
          logoObjectKey: updated.logoObjectKey,
        },
      },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
