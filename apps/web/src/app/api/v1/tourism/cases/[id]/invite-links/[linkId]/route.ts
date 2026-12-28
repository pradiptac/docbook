import { prisma } from "@docbook/database";
import { withdrawTourismInviteLink } from "@docbook/business-logic";
import { tourismRoute } from "@/lib/tourism-route";

/** Withdraw an unused invitation link. */
export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string; linkId: string }> }) {
  const { id, linkId } = await ctx.params;
  return tourismRoute((userId) => withdrawTourismInviteLink(prisma, userId, id, linkId), { inPerson: true });
}
