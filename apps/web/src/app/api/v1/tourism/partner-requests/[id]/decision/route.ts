import { prisma } from "@docbook/database";
import { decideTourismQuote } from "@docbook/business-logic";
import { tourismQuoteDecisionSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** The patient chooses a quote or declines it. DoctorX charges nothing. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) =>
      decideTourismQuote(
        prisma,
        userId,
        id,
        await tourismBody(request, tourismQuoteDecisionSchema),
      ),
    { inPerson: true, limit: { key: "partner-decision", perHour: 60 } },
  );
}
