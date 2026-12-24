import { prisma } from "@docbook/database";
import { reorderPlan } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Items to reorder now: stock, use per day over 30 days, days left and a suggested quantity. */
export async function GET() {
  return meRoute((userId) => reorderPlan(prisma, userId), {
    roles: ["CLINIC_OWNER", "SUPER_ADMIN"],
  });
}
