import { prisma } from "@docbook/database";
import { sendTourismOption, withdrawTourismOption } from "@docbook/business-logic";
import { tourismOptionSchema, tourismOptionWithdrawSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** The provider sends an estimate or replaces their own. Not after the patient has chosen. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) => sendTourismOption(prisma, userId, id, await tourismBody(request, tourismOptionSchema)),
    { status: 201, inPerson: true, limit: { key: "option", perHour: 60 } },
  );
}

/** The provider takes their estimate back. The request stays open. */
export async function DELETE(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) => withdrawTourismOption(prisma, userId, id, (await tourismBody(request, tourismOptionWithdrawSchema)).optionId),
    { inPerson: true, limit: { key: "option", perHour: 60 } },
  );
}
