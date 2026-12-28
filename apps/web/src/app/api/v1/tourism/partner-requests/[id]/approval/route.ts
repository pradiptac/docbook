import { prisma } from "@docbook/database";
import {
  answerTourismPartnerApproval,
  takeBackTourismPartnerRequest,
} from "@docbook/business-logic";
import { tourismPartnerApprovalSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** The patient sends a travel request exactly as shown, or not. needs: the accessibility needs on the screen if ticked, else null. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) =>
      answerTourismPartnerApproval(
        prisma,
        userId,
        id,
        await tourismBody(request, tourismPartnerApprovalSchema),
      ),
    { inPerson: true, limit: { key: "partner-approval", perHour: 60 } },
  );
}

/** The patient takes a sent or chosen request back. The partner stops seeing it at once. */
export async function DELETE(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    (userId) => takeBackTourismPartnerRequest(prisma, userId, id),
    { inPerson: true, limit: { key: "partner-approval", perHour: 60 } },
  );
}
