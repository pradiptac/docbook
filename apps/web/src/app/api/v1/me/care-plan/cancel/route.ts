import { prisma } from "@docbook/database";
import { cancelMyCarePlan } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Stop renewing my care plan; it stays usable until the paid period ends. */
export async function POST() {
  return meRoute((userId) => cancelMyCarePlan(prisma, userId));
}
