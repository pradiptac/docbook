import { prisma } from "@docbook/database";
import { withdrawTourismRequest } from "@docbook/business-logic";
import { tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** Staff: take back an open request. The provider stops seeing it at once. Not after the patient has chosen. */
export async function DELETE(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(async (userId) => withdrawTourismRequest(prisma, userId, id), { limit: { key: "request", perHour: 60 } });
}
