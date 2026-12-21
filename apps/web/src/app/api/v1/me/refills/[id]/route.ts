import { prisma } from "@docbook/database";
import { cancelRefill } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Withdraw an open refill request (own requests only). */
export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => cancelRefill(prisma, userId, id));
}
