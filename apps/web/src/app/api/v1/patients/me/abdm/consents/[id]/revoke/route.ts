import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { revokeConsent, toConsentDto } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_request: Request, ctx: Ctx) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  const { id } = await ctx.params;
  try {
    const row = await revokeConsent(prisma, authed.userId, id);
    return Response.json(toConsentDto(row), {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
