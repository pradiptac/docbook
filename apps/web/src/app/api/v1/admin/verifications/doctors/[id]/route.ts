import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  decideDoctorVerification,
  toDoctorDto,
} from "@docbook/business-logic";
import { adminVerificationDecisionSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = adminVerificationDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid verification decision.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const doctor = await decideDoctorVerification(
      prisma,
      id,
      authz.userId,
      parsed.data.decision,
      parsed.data.rejectionReason,
    );
    return Response.json(
      { doctor: toDoctorDto(doctor) },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
