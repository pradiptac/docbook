import { prisma } from "@docbook/database";
import { endGoal } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** End a goal (it stays in the list for a while as ended). */
export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => endGoal(prisma, userId, id), {
    roles: ["PATIENT"],
  });
}
