import { prisma } from "@docbook/database";
import { getTourismFeeFinance } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Super Admin: medical travel coordination fees collected, refunded and kept, and refunds that need a check. */
export async function GET() {
  return meRoute((userId) => getTourismFeeFinance(prisma, userId), { roles: ["SUPER_ADMIN"] });
}
