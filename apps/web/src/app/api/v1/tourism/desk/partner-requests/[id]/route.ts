import { prisma } from "@docbook/database";
import { withdrawTourismPartnerRequest } from "@docbook/business-logic";
import { tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** Coordinators: take a partner request back before the patient has chosen. */
export async function DELETE(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    (userId) => withdrawTourismPartnerRequest(prisma, userId, id),
    { inPerson: true, limit: { key: "partner-request", perHour: 60 } },
  );
}
