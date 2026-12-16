import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { saveClinicOrganization, toClinicDto } from "@docbook/business-logic";
import { clinicOrganizationSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function PUT(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  const body = await request.json().catch(() => null);
  const parsed = clinicOrganizationSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid organization details.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const clinic = await saveClinicOrganization(
      prisma,
      authed.userId,
      parsed.data,
    );
    return Response.json(toClinicDto(clinic), {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
