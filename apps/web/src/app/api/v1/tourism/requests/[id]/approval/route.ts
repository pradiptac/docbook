import { prisma } from "@docbook/database";
import { answerTourismRequestApproval, takeBackTourismRequest } from "@docbook/business-logic";
import { tourismApprovalSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** The patient reads a request and sends it to the provider, or not. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) => answerTourismRequestApproval(prisma, userId, id, await tourismBody(request, tourismApprovalSchema)),
    { inPerson: true, limit: { key: "approval", perHour: 60 } },
  );
}

/** The patient takes a sent request back. The provider stops seeing it at once; bookings stay. */
export async function DELETE(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(async (userId) => takeBackTourismRequest(prisma, userId, id), { inPerson: true });
}
