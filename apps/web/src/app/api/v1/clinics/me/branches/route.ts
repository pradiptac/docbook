import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { saveClinicBranches, toClinicDto } from "@docbook/business-logic";
import { clinicBranchesSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function PUT(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  const body = await request.json().catch(() => null);
  const parsed = clinicBranchesSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid branch details.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const clinic = await saveClinicBranches(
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
