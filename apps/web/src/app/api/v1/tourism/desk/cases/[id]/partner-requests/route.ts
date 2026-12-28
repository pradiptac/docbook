import { prisma } from "@docbook/database";
import { createTourismPartnerRequest } from "@docbook/business-logic";
import { tourismPartnerRequestSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** Coordinators: write a request to a travel partner. It is sent only when the patient agrees. Refused when the message names the patient, the treatment or a provider of the case. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) =>
      createTourismPartnerRequest(
        prisma,
        userId,
        id,
        await tourismBody(request, tourismPartnerRequestSchema),
      ),
    {
      status: 201,
      inPerson: true,
      limit: { key: "partner-request", perHour: 60 },
    },
  );
}
