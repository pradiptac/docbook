import { prisma } from "@docbook/database";
import { listReachCampaignsAdmin } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Super Admin: sponsored listing campaigns with delivery. */
export async function GET() {
  return meRoute(() => listReachCampaignsAdmin(prisma), { roles: ["SUPER_ADMIN"] });
}
