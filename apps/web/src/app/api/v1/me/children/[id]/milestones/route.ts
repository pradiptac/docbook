import { prisma } from "@docbook/database";
import { setMilestone } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** `{ milestoneKey, checked: boolean }` */
export async function PUT(request: Request, context: Ctx) {
  const { id } = await context.params;
  const b = await readJson(request);
  return meRoute((userId) => setMilestone(prisma, userId, id, b));
}
