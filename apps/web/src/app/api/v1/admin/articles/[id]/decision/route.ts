import { prisma } from "@docbook/database";
import { decideArticle } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Super Admin: `publish`, `request_changes` (with a note), `archive` or `unpublish`. The doctor author is told. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return meRoute(async (userId) => decideArticle(prisma, userId, id, await readJson(request)), { roles: ["SUPER_ADMIN"] });
}
