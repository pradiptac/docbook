import { prisma } from "@docbook/database";
import { addGrowthMeasurement } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** `{ measuredOn?: "yyyy-mm-dd", weightKg?, heightCm?, headCm?, note? }`: at least one measurement. */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  const b = await readJson(request);
  return meRoute((userId) => addGrowthMeasurement(prisma, userId, id, b), {
    status: 201,
  });
}
