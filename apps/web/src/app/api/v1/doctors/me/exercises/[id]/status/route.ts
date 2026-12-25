import { prisma } from "@docbook/database";
import { setExercisePlanStatus } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan L1: end an exercise plan `{ status: "done" | "stopped" }`. The patient is told. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute(
    async (userId) =>
      setExercisePlanStatus(prisma, userId, id, await readJson(request)),
    { roles: ["DOCTOR"] },
  );
}
