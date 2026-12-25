import { prisma } from "@docbook/database";
import { addKickCount } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** One kick-count session: `{ kicks, minutes }`. */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  const b = await readJson(request);
  return meRoute((userId) => addKickCount(prisma, userId, id, b), {
    status: 201,
  });
}
