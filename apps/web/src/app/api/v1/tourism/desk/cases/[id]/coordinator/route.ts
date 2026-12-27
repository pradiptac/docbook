import { prisma } from "@docbook/database";
import { assignTourismCoordinator } from "@docbook/business-logic";
import { tourismAssignSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

/** Super Admin: give a case to a coordinator, or take it back with null. */
export async function PUT(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) => {
      const { coordinatorUserId } = await tourismBody(request, tourismAssignSchema);
      return { case: await assignTourismCoordinator(prisma, userId, id, coordinatorUserId) };
    },
    { limit: { key: "desk", perHour: 300 } },
  );
}
