import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { clinicInviteDoctor, toAssociationDto } from "@docbook/business-logic";
import { clinicInviteDoctorSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function POST(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  const body = await request.json().catch(() => null);
  const parsed = clinicInviteDoctorSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid invite payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const { association, inviteToken } = await clinicInviteDoctor(
      prisma,
      authed.userId,
      parsed.data,
    );
    return Response.json(
      {
        ...toAssociationDto(association, { includeInviteTokenHint: true }),
        inviteToken,
      },
      {
        status: 201,
        headers: { "cache-control": "private, no-store" },
      },
    );
  } catch (error) {
    return jsonError(error);
  }
}
