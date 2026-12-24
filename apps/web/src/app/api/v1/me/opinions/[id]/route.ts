import { prisma } from "@docbook/database";
import { getMyOpinion } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** One of your second-opinion questions, with the doctor's answer when ready. */
export async function GET(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => getMyOpinion(prisma, userId, id));
}
