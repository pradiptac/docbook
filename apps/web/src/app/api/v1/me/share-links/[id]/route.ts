import { prisma } from "@docbook/database";
import { revokeShareLink } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Revoke one of the user's own share links. */
export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => revokeShareLink(prisma, userId, id));
}
