import { prisma } from "@docbook/database";
import { unlinkTourismBooking } from "@docbook/business-logic";
import { tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** The patient takes a booking off the trip. The booking is not cancelled. */
export async function DELETE(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(async (userId) => unlinkTourismBooking(prisma, userId, id), { inPerson: true });
}
