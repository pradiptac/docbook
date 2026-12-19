import { prisma } from "@docbook/database";
import { AuthorizationError, getPublicQuestion } from "@docbook/business-logic";
import { publicRoute } from "@/lib/public-route";

type Ctx = { params: Promise<{ slug: string }> };

/** Public: one answered question with its doctor answers. The asker is never identified. */
export async function GET(_request: Request, ctx: Ctx) {
  const { slug } = await ctx.params;
  return publicRoute(async () => {
    const q = await getPublicQuestion(prisma, slug);
    if (!q) throw new AuthorizationError("NOT_FOUND", "Question not found.", 404);
    return q;
  });
}
