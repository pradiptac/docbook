import { prisma } from "@docbook/database";
import { createTourismRequest } from "@docbook/business-logic";
import { tourismRequestSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** Staff: write a request to one doctor, clinic or lab. The provider gets nothing until the patient sends it. The same idempotencyKey twice makes one request. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) => createTourismRequest(prisma, userId, id, await tourismBody(request, tourismRequestSchema)),
    { status: 201, limit: { key: "request", perHour: 60 } },
  );
}
