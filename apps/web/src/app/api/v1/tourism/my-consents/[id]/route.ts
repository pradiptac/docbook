import { prisma } from "@docbook/database";
import { revokeTourismConsent } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Stop sharing, at once. Works on a closed request and while medical tourism is switched off, without a rate limit. */
export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return meRoute((userId) => revokeTourismConsent(prisma, userId, id));
}
