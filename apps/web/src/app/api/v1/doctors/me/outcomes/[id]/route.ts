import { prisma } from "@docbook/database";
import { markFeelingSeen } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Mark a "not feeling better" answer as handled: `{ seen: boolean }`. */
export async function PATCH(request: Request, context: Ctx) {
  const { id } = await context.params;
  const body = await readJson(request);
  return meRoute(
    (userId) => markFeelingSeen(prisma, userId, id, body.seen !== false),
    { roles: ["DOCTOR"] },
  );
}
