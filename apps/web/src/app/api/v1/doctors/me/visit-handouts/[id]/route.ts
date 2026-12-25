import { prisma } from "@docbook/database";
import { detachHandout } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Take back a leaflet given by mistake. */
export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => detachHandout(prisma, userId, id), {
    roles: ["DOCTOR"],
  });
}
