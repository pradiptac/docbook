import { prisma } from "@docbook/database";
import { listTourismPartnerRequests } from "@docbook/business-logic";
import { tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** The travel partner requests of a trip with questions, quotes and progress. For the patient, staff and helpers who may see health details; other helpers get an empty list. */
export async function GET(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(async (userId) => ({
    requests: await listTourismPartnerRequests(prisma, userId, id),
  }));
}
