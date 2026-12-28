import { prisma } from "@docbook/database";
import { answerTourismInvite } from "@docbook/business-logic";
import { tourismInviteAnswerSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

/** Accept or decline my phone invitation. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) => answerTourismInvite(prisma, userId, id, (await tourismBody(request, tourismInviteAnswerSchema)).answer),
    { inPerson: true, limit: { key: "answer", perHour: 30 } },
  );
}
