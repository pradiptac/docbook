import { prisma } from "@docbook/database";
import { getMyCarePlan } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** My care plan: the live plan, allowance used this month and today, covered family. */
export async function GET() {
  return meRoute((userId) => getMyCarePlan(prisma, userId));
}
