import { prisma } from "@docbook/database";
import { markInventoryOrdered } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Note a reorder you placed: `{ qty }`. Cleared when stock is received. */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  const body = await readJson(request);
  return meRoute(
    (userId) => markInventoryOrdered(prisma, userId, id, Number(body.qty)),
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}
