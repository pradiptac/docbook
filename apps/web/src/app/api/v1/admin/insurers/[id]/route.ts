import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { deleteInsuranceProvider, updateInsuranceProvider } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const { id } = await ctx.params;
  try {
    const body = await request.json().catch(() => null);
    const row = await updateInsuranceProvider(prisma, id, body, authed.userId);
    return Response.json(row, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(_request: Request, ctx: Ctx) {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const { id } = await ctx.params;
  try {
    const result = await deleteInsuranceProvider(prisma, id, authed.userId);
    return Response.json(result, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
