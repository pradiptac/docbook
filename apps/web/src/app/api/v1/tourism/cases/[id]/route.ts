import { prisma } from "@docbook/database";
import { getTourismCase, updateTourismCase } from "@docbook/business-logic";
import { tourismCaseSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** One trip request with its timeline. Helpers get a reduced view; staff opening it is audited. */
export async function GET(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(async (userId) => ({ case: await getTourismCase(prisma, userId, id) }));
}

/** The patient replaces the details of an open trip request. */
export async function PUT(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) => ({ case: await updateTourismCase(prisma, userId, id, await tourismBody(request, tourismCaseSchema)) }),
    { inPerson: true, limit: { key: "edit", perHour: 60 } },
  );
}
