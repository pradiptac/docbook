import { prisma } from "@docbook/database";
import { endProgram } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** End a programme. Its readings stay in the patient's record. */
export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => endProgram(prisma, userId, id), {
    roles: ["DOCTOR"],
  });
}
