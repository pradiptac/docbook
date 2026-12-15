import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  listClinicAssociations,
  toAssociationDto,
} from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  try {
    const rows = await listClinicAssociations(prisma, authed.userId);
    return Response.json(
      rows.map((r) => toAssociationDto(r, { includeInviteTokenHint: true })),
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
