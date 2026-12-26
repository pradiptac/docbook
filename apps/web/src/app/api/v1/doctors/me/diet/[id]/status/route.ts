import { prisma } from "@docbook/database";
import { setDietPlanStatus } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan L2: end a diet plan `{ status: "done" | "stopped" }`. The patient is told. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute(
    async (userId) =>
      setDietPlanStatus(prisma, userId, id, await readJson(request)),
    { roles: ["DOCTOR"] },
  );
}
