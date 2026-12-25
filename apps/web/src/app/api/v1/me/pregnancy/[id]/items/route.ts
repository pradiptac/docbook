import { prisma } from "@docbook/database";
import { setPregnancyItem } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** `{ itemKey, done: boolean }` for a check-up, scan, test or vaccine. */
export async function PUT(request: Request, context: Ctx) {
  const { id } = await context.params;
  const b = await readJson(request);
  return meRoute((userId) => setPregnancyItem(prisma, userId, id, b));
}
