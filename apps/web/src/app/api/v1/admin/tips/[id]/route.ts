import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { adminUpdateTip } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };
const noStore = { "cache-control": "private, no-store" };

/** Plan I1: edit a library tip or quiz, or send only `{ active }` to switch it on or off. */
export async function PATCH(request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await ctx.params;
  try {
    const body = ((await request.json().catch(() => null)) ?? {}) as Record<
      string,
      unknown
    >;
    return Response.json(await adminUpdateTip(prisma, id, body), {
      headers: noStore,
    });
  } catch (error) {
    return jsonError(error);
  }
}
