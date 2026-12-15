import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { doctorAcceptInvite, toAssociationDto } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Props = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Props) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  const { id } = await params;

  const body = (await request.json().catch(() => ({}))) as {
    inviteToken?: string;
  };

  try {
    const association = await doctorAcceptInvite(
      prisma,
      authed.userId,
      id,
      body.inviteToken,
    );
    return Response.json(toAssociationDto(association), {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
