import { prisma } from "@docbook/database";
import {
  removeTourismPlanItem,
  updateTourismPlanItem,
} from "@docbook/business-logic";
import {
  tourismPlanRemoveSchema,
  tourismPlanUpdateSchema,
} from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** Change an entry of the trip plan. version: the one on the screen; 409 if someone changed it since. */
export async function PUT(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) =>
      updateTourismPlanItem(
        prisma,
        userId,
        id,
        await tourismBody(request, tourismPlanUpdateSchema),
      ),
    { inPerson: true, limit: { key: "plan", perHour: 200 } },
  );
}

/** Remove an entry (body: version). */
export async function DELETE(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) =>
      removeTourismPlanItem(
        prisma,
        userId,
        id,
        (await tourismBody(request, tourismPlanRemoveSchema)).version,
      ),
    { inPerson: true, limit: { key: "plan", perHour: 200 } },
  );
}
