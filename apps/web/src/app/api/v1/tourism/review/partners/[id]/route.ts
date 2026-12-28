import { prisma } from "@docbook/database";
import { decideTourismPartner } from "@docbook/business-logic";
import { tourismPartnerDecisionSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** Super Admins: approve, refuse, suspend or reinstate a travel business (answer, submissions, reason). The partner role follows. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) =>
      decideTourismPartner(
        prisma,
        userId,
        id,
        await tourismBody(request, tourismPartnerDecisionSchema),
      ),
    { inPerson: true, limit: { key: "partner-review", perHour: 200 } },
  );
}
