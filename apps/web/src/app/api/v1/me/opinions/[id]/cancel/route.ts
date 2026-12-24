import { prisma } from "@docbook/database";
import { cancelMyOpinion } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Withdraw a question that hasn't been answered yet; a paid one is refunded in full. */
export async function POST(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => cancelMyOpinion(prisma, userId, id));
}
