import { prisma } from "@docbook/database";
import { acceptInstantConsult } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Doctor accepts a waiting consult. Only the first doctor wins (409 ALREADY_TAKEN for the rest). */
export async function POST(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => acceptInstantConsult(prisma, userId, id), { roles: ["DOCTOR"] });
}
