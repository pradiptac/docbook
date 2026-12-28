import { prisma } from "@docbook/database";
import { getTourismBookingChoices, linkTourismBooking } from "@docbook/business-logic";
import { tourismLinkBookingSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** For a chosen provider: the normal booking pages, and the patient's own upcoming bookings there that are not on a trip yet. */
export async function GET(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(async (userId) => getTourismBookingChoices(prisma, userId, id), { inPerson: true });
}

/** The patient adds one of those bookings to the trip. The booking itself does not change. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) => linkTourismBooking(prisma, userId, id, (await tourismBody(request, tourismLinkBookingSchema)).bookingId),
    { status: 201, inPerson: true, limit: { key: "link-booking", perHour: 60 } },
  );
}
