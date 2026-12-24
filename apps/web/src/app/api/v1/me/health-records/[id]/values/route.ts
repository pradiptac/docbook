import { prisma } from "@docbook/database";
import { readReportValues, saveReportValues } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Values read from one of your PDF lab reports, for you to check. Nothing is saved. */
export async function GET(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => readReportValues(prisma, userId, id));
}

/** Save the values you checked. Body: `takenOn` (YYYY-MM-DD), `values: [{ test, value }]`. */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  const body = await readJson(request);
  return meRoute((userId) => saveReportValues(prisma, userId, id, body), {
    status: 201,
  });
}
