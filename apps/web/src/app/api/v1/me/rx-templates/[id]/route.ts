import { prisma } from "@docbook/database";
import { deleteRxTemplate } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => deleteRxTemplate(prisma, userId, id), { roles: ["DOCTOR", "SUPER_ADMIN"] });
}
