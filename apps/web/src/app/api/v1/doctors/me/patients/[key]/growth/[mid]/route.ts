import { prisma } from "@docbook/database";
import { doctorDeleteGrowthMeasurement } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ key: string; mid: string }> };

/** Removes a reading you recorded. */
export async function DELETE(_request: Request, context: Ctx) {
  const { key, mid } = await context.params;
  return meRoute(
    (userId) =>
      doctorDeleteGrowthMeasurement(
        prisma,
        userId,
        decodeURIComponent(key),
        mid,
      ),
    {
      roles: ["DOCTOR"],
    },
  );
}
