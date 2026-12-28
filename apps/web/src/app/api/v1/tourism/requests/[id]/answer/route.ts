import { prisma } from "@docbook/database";
import { answerTourismQuestion } from "@docbook/business-logic";
import { tourismAnswerSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** The patient answers the provider's question. The provider gets the answer as written. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) => answerTourismQuestion(prisma, userId, id, await tourismBody(request, tourismAnswerSchema)),
    { inPerson: true, limit: { key: "answer", perHour: 60 } },
  );
}
