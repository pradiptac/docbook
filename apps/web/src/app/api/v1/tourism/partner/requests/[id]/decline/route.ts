import { prisma } from "@docbook/database";
import { declineTourismPartnerRequest } from "@docbook/business-logic";
import { tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** Say no to a request. It leaves the list. */
export async function POST(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    (userId) => declineTourismPartnerRequest(prisma, userId, id),
    { inPerson: true, limit: { key: "partner-decline", perHour: 60 } },
  );
}
