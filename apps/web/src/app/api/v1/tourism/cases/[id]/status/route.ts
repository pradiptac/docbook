import { prisma } from "@docbook/database";
import { changeTourismCaseStatus } from "@docbook/business-logic";
import { tourismStatusSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

/** Move a trip request to one of its `nextStatuses` (the patient: pause, resume, cancel; staff: the other steps too). */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) => ({ case: await changeTourismCaseStatus(prisma, userId, id, await tourismBody(request, tourismStatusSchema)) }),
    { inPerson: true, limit: { key: "status", perHour: 120 } },
  );
}
