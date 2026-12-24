import { prisma } from "@docbook/database";
import { carePointsView } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Your care points: balance, how to earn, history and reward codes. */
export async function GET() {
  return meRoute((userId) => carePointsView(prisma, userId));
}
