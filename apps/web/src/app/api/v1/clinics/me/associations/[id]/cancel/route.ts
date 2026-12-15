import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { cancelAssociation, toAssociationDto } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Props = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Props) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  const { id } = await params;

  try {
    const association = await cancelAssociation(
      prisma,
      authed.userId,
      id,
      "clinic",
    );
    return Response.json(toAssociationDto(association), {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
