import { prisma } from "@docbook/database";
import { getTourismFee, startTourismFee } from "@docbook/business-logic";
import { tourismFeeStartSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** The coordination fee: `offer` to pay now, `fees` paid so far, and what comes back on cancelling. Null for helpers. */
export async function GET(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(async (userId) => ({ fee: await getTourismFee(prisma, userId, id) }));
}

/** The patient agrees to the fee on the screen (`key` from the offer) and gets the payment to pay. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(async (userId) => startTourismFee(prisma, userId, id, await tourismBody(request, tourismFeeStartSchema)), {
    limit: { key: "fee", perHour: 20 },
    inPerson: true,
  });
}
