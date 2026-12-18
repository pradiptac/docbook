import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { setDefaultLandingTemplate } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await ctx.params;
  try {
    const template = await setDefaultLandingTemplate(
      prisma,
      id,
      authz.userId,
    );
    return Response.json(
      { template },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
