import { prisma } from "@docbook/database";
import { listTourismPartnerRequests, tourismPartnerLastDay } from "@docbook/business-logic";
import { tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** The travel partner requests of a trip with questions, quotes and progress. For the patient, staff and helpers who may see health details; other helpers get an empty list. lastDays: by request id, how long a request sent today can be read at the latest. */
export async function GET(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(async (userId) => {
    const requests = await listTourismPartnerRequests(prisma, userId, id);
    const lastDays = Object.fromEntries(requests.flatMap((r) => (r.status === "AWAITING_APPROVAL" && r.dateTo ? [[r.id, tourismPartnerLastDay(r.dateTo)]] : [])));
    return { requests, lastDays };
  });
}
