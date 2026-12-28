import { prisma } from "@docbook/database";
import { askTourismPatientAsPartner } from "@docbook/business-logic";
import { tourismQuestionSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** Ask the patient a question before the quote. One at a time, up to 5. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) =>
      askTourismPatientAsPartner(
        prisma,
        userId,
        id,
        (await tourismBody(request, tourismQuestionSchema)).question,
      ),
    { inPerson: true, limit: { key: "partner-question", perHour: 30 } },
  );
}
