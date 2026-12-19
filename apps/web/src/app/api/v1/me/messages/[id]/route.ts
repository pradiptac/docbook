import { prisma } from "@docbook/database";
import { getVisitThread, postVisitMessage } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Patient or doctor of the visit. */
export async function GET(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => getVisitThread(prisma, userId, id));
}

/** `{ body }` */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(async (userId) => postVisitMessage(prisma, userId, id, String((await readJson(request)).body ?? "")), {
    status: 201,
  });
}
