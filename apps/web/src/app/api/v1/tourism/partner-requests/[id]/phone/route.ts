import { prisma } from "@docbook/database";
import { shareTourismPhone } from "@docbook/business-logic";
import { tourismPhoneSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** The patient lets the chosen partner see their phone number (phone: the number on the screen). */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) =>
      shareTourismPhone(prisma, userId, id, {
        share: true,
        ...(await tourismBody(request, tourismPhoneSchema)),
      }),
    { inPerson: true, limit: { key: "partner-phone", perHour: 30 } },
  );
}

/** The patient takes the phone number back. */
export async function DELETE(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    (userId) => shareTourismPhone(prisma, userId, id, { share: false }),
    { inPerson: true },
  );
}
