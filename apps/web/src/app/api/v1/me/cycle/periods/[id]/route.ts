import { prisma } from "@docbook/database";
import { editPeriod, removePeriod } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Send only what changed (for example `{ endOn }` when the period ends). */
export async function PATCH(request: Request, context: Ctx) {
  const { id } = await context.params;
  const b = await readJson(request);
  return meRoute((userId) => editPeriod(prisma, userId, id, b));
}

export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => removePeriod(prisma, userId, id));
}
