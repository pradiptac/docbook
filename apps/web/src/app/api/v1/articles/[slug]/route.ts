import { prisma } from "@docbook/database";
import { AuthorizationError, getPublicArticle } from "@docbook/business-logic";
import { publicRoute } from "@/lib/public-route";

type Ctx = { params: Promise<{ slug: string }> };

/** Public: one published article with its author and medical reviewer. */
export async function GET(_request: Request, ctx: Ctx) {
  const { slug } = await ctx.params;
  return publicRoute(async () => {
    const a = await getPublicArticle(prisma, slug);
    if (!a) throw new AuthorizationError("NOT_FOUND", "Article not found.", 404);
    return a;
  });
}
