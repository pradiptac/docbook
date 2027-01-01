import { prisma } from "@docbook/database";
import { deleteActivitySession } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Remove a workout. */
export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return meRoute((userId) => deleteActivitySession(prisma, userId, id), { roles: ["PATIENT"] });
}
