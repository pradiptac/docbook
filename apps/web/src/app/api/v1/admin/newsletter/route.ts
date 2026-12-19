import { prisma } from "@docbook/database";
import { getNewsletterOverview } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Super Admin: subscriber counts by status and audience, and recent sends. */
export async function GET() {
  return meRoute(() => getNewsletterOverview(prisma), { roles: ["SUPER_ADMIN"] });
}
