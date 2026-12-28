import { prisma } from "@docbook/database";
import { askTourismPatient } from "@docbook/business-logic";
import { tourismQuestionSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** The provider asks the patient a question: one at a time, at most 5. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) => askTourismPatient(prisma, userId, id, (await tourismBody(request, tourismQuestionSchema)).question),
    { status: 201, inPerson: true, limit: { key: "question", perHour: 60 } },
  );
}
