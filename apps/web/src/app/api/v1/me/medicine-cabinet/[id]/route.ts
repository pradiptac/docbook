import { prisma } from "@docbook/database";
import { removeCabinetItem, updateCabinetItem } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Send only the fields that changed. */
export async function PATCH(request: Request, context: Ctx) {
  const { id } = await context.params;
  const b = await readJson(request);
  return meRoute((userId) => updateCabinetItem(prisma, userId, id, b));
}

export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => removeCabinetItem(prisma, userId, id));
}
