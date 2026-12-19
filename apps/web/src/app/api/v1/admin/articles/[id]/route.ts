import { prisma } from "@docbook/database";
import { getArticleForEditor, updateEditorArticle } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return meRoute(() => getArticleForEditor(prisma, id), { roles: ["SUPER_ADMIN"] });
}

/** Super Admin: edit any article, including published ones. Sets author and medical reviewer. */
export async function PUT(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return meRoute(async (userId) => updateEditorArticle(prisma, userId, id, await readJson(request)), { roles: ["SUPER_ADMIN"] });
}
