import { prisma } from "@docbook/database";
import { updateExercisePlan } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan L1: edit an active exercise plan (same body as creating it). A sent plan's patient is told it changed. */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute(
    async (userId) =>
      updateExercisePlan(prisma, userId, id, await readJson(request)),
    { roles: ["DOCTOR"] },
  );
}
