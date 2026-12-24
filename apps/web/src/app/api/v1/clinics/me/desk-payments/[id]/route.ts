import { prisma } from "@docbook/database";
import { voidDeskPayment } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Remove an entry made by mistake (kept on record as voided). Not allowed once the day is closed. */
export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => voidDeskPayment(prisma, userId, id), {
    roles: ["CLINIC_OWNER", "CLINIC_STAFF"],
  });
}
