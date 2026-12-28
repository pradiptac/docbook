import { prisma } from "@docbook/database";
import { decideTourismOption } from "@docbook/business-logic";
import { tourismDecisionSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** The patient chooses an estimate, declines it, or takes the choice back. Books and charges nothing. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) => decideTourismOption(prisma, userId, id, await tourismBody(request, tourismDecisionSchema)),
    { inPerson: true, limit: { key: "decision", perHour: 60 } },
  );
}
