import { prisma } from "@docbook/database";
import { updatePregnancy } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** `{ dueDate }` when a scan moves it, or `{ outcome: "born" | "ended" }` to close it. */
export async function PATCH(request: Request, context: Ctx) {
  const { id } = await context.params;
  const b = await readJson(request);
  return meRoute((userId) => updatePregnancy(prisma, userId, id, b));
}
