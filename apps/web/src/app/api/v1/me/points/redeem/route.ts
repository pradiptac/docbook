import { prisma } from "@docbook/database";
import { redeemCarePoints } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Turn points into a personal one-time discount code (valid 90 days). */
export async function POST() {
  return meRoute((userId) => redeemCarePoints(prisma, userId), { status: 201 });
}
