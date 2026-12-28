import { prisma } from "@docbook/database";
import { updateTourismProgress } from "@docbook/business-logic";
import { tourismProgressSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** Update a chosen request: from, to (CONFIRMED with bookingReference, IN_PROGRESS, DONE, or CANNOT with reason). */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) =>
      updateTourismProgress(
        prisma,
        userId,
        id,
        await tourismBody(request, tourismProgressSchema),
      ),
    { inPerson: true, limit: { key: "partner-progress", perHour: 60 } },
  );
}
