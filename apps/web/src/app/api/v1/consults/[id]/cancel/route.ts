import { prisma } from "@docbook/database";
import { cancelInstantConsult } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Patient cancels before a doctor joins; a paid consult is refunded in full. */
export async function POST(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => cancelInstantConsult(prisma, userId, id));
}
