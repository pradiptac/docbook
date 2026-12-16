import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { deleteSeoPage } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, ctx: Ctx) {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const { id } = await ctx.params;
  try {
    await deleteSeoPage(prisma, authed.userId, id);
    return new Response(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
