import { prisma } from "@docbook/database";
import { deleteReminder, updateReminder } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(async (userId) => {
    const b = await readJson(request);
    return updateReminder(prisma, userId, id, {
      active: typeof b.active === "boolean" ? b.active : undefined,
      times: Array.isArray(b.times) ? b.times.map(String) : undefined,
      // Stock: tablets/doses left (null clears) and the reorder point (3, 5, 7 or 10).
      pillsLeft: "pillsLeft" in b ? b.pillsLeft : undefined,
      refillAtPills: "refillAtPills" in b ? b.refillAtPills : undefined,
    });
  });
}

export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => deleteReminder(prisma, userId, id));
}
