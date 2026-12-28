import { prisma } from "@docbook/database";
import { withdrawTourismInvite } from "@docbook/business-logic";
import { tourismInviteWithdrawSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

/** Take back an unanswered phone invitation. The answer is the same for every number. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) => withdrawTourismInvite(prisma, userId, id, await tourismBody(request, tourismInviteWithdrawSchema)),
    { inPerson: true, limit: { key: "invite", perHour: 10 } },
  );
}
