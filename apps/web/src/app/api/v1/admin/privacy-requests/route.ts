import { prisma } from "@docbook/database";
import { listPrivacyRequestsForAdmin } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Super Admin: open requests for a data copy or an erasure, oldest first, and the last closed ones. Never the copy itself. */
export async function GET() {
  return meRoute(async (userId) => listPrivacyRequestsForAdmin(prisma, userId), { roles: ["SUPER_ADMIN"] });
}
