import { prisma } from "@docbook/database";
import { getConsultRoom } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Consult room state and messages (patient, assigned doctor or Super Admin). Poll every few seconds. */
export async function GET(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => getConsultRoom(prisma, userId, id));
}
