import { prisma } from "@docbook/database";
import { addTourismPlanItem, getTourismPlan } from "@docbook/business-logic";
import { tourismPlanAddSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** The trip plan: entries by time with a time zone each, and real bookings read live. Helpers without health access see appointments as a time only. */
export async function GET(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute((userId) => getTourismPlan(prisma, userId, id));
}

/** The patient or staff add an entry: type, status, title, place, note, start and end (local, zone, twice), partnerRequestId, idempotencyKey. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) =>
      addTourismPlanItem(
        prisma,
        userId,
        id,
        await tourismBody(request, tourismPlanAddSchema),
      ),
    { status: 201, inPerson: true, limit: { key: "plan", perHour: 200 } },
  );
}
