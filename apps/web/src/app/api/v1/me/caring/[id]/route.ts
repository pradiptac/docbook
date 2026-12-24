import { prisma } from "@docbook/database";
import { caringView } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** What a caregiver sees for the person they help: visits, doses, medicines, reports. */
export async function GET(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => caringView(prisma, userId, id), {
    roles: ["PATIENT"],
  });
}
