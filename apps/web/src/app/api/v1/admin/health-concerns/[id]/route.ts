import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { deleteHealthConcern, updateHealthConcern } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };
const noStore = { "cache-control": "private, no-store" };

/** Edit a problem or body area: names, keywords, speciality, order or active state. */
export async function PATCH(request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await ctx.params;
  try {
    const body = await request.json().catch(() => null);
    const item = await updateHealthConcern(prisma, id, body, authz.userId);
    return Response.json({ item }, { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}

/** Remove a problem or body area. */
export async function DELETE(_request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await ctx.params;
  try {
    await deleteHealthConcern(prisma, id, authz.userId);
    return new Response(null, { status: 204, headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}
