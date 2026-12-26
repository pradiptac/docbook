import { prisma } from "@docbook/database";
import { updateDietPlan } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan L2: edit an active diet plan (same body as creating it). A sent plan's patient is told it changed. */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute(
    async (userId) =>
      updateDietPlan(prisma, userId, id, await readJson(request)),
    { roles: ["DOCTOR"] },
  );
}
