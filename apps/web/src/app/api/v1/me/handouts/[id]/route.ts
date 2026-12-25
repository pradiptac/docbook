import { prisma } from "@docbook/database";
import { getPatientHandout } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** One leaflet as blocks (`en`, and `hi` when there is a Hindi version). Opening it marks it read. */
export async function GET(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => getPatientHandout(prisma, userId, id));
}
