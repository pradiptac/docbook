import { prisma } from "@docbook/database";
import { deleteNoteTemplate } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => deleteNoteTemplate(prisma, userId, id), {
    roles: ["DOCTOR"],
  });
}
