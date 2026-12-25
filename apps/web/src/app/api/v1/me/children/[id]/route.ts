import { prisma } from "@docbook/database";
import { getChildHealth, setChildSex } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Growth chart, milestones and vaccines for one child. */
export async function GET(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => getChildHealth(prisma, userId, id));
}

/** `{ sex: "female" | "male" }`, which picks the WHO growth curves. */
export async function PATCH(request: Request, context: Ctx) {
  const { id } = await context.params;
  const b = await readJson(request);
  return meRoute((userId) => setChildSex(prisma, userId, id, b.sex));
}
