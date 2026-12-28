import { prisma } from "@docbook/database";
import { listTourismBookings, listTourismRequests, tourismRequestLastDay } from "@docbook/business-logic";
import { tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** The requests of a trip with the providers' questions and estimates, and the bookings on it with their status now. lastDay: how long a request sent today can be read at the latest. For the patient, staff and helpers who may see health details; other helpers get empty lists. */
export async function GET(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(async (userId) => {
    const [requests, bookings] = await Promise.all([listTourismRequests(prisma, userId, id), listTourismBookings(prisma, userId, id)]);
    return { requests, bookings, lastDay: tourismRequestLastDay() };
  });
}
