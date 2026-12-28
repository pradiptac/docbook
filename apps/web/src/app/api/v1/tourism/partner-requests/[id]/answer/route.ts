import { prisma } from "@docbook/database";
import { answerTourismPartnerQuestion } from "@docbook/business-logic";
import { tourismAnswerSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** The patient answers the partner's question, word for word. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) =>
      answerTourismPartnerQuestion(
        prisma,
        userId,
        id,
        await tourismBody(request, tourismAnswerSchema),
      ),
    { inPerson: true, limit: { key: "partner-answer", perHour: 60 } },
  );
}
