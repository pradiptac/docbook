import { prisma } from "@docbook/database";
import { createTourismCase, listMyTourismCases } from "@docbook/business-logic";
import { tourismCaseSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

/** My trip requests, and the ones I help with. */
export async function GET() {
  return tourismRoute(async (userId) => ({ cases: await listMyTourismCases(prisma, userId) }));
}

/** Open a trip request for myself (up to 3 open at a time). */
export async function POST(request: Request) {
  return tourismRoute(
    async (userId) => ({ case: await createTourismCase(prisma, userId, await tourismBody(request, tourismCaseSchema)) }),
    { status: 201, inPerson: true, limit: { key: "create", perHour: 10 } },
  );
}
