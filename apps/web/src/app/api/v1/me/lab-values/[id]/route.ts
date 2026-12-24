import { prisma } from "@docbook/database";
import { deleteLabValue } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Remove one of your lab results. */
export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => deleteLabValue(prisma, userId, id));
}
