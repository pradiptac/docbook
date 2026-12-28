import { prisma } from "@docbook/database";
import { declineTourismRequest } from "@docbook/business-logic";
import { tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** The provider declines. The request leaves their list. */
export async function POST(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(async (userId) => declineTourismRequest(prisma, userId, id), { inPerson: true, limit: { key: "decline", perHour: 60 } });
}
