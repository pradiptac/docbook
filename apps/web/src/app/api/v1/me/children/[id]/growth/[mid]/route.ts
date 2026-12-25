import { prisma } from "@docbook/database";
import { deleteGrowthMeasurement } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string; mid: string }> };

/** Removes a reading you added at home. */
export async function DELETE(_request: Request, context: Ctx) {
  const { id, mid } = await context.params;
  return meRoute((userId) => deleteGrowthMeasurement(prisma, userId, id, mid));
}
