import { prisma } from "@docbook/database";
import { listMyLiveTourismConsents } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** What I still share, on any trip request. Answers also while medical tourism is switched off. */
export async function GET() {
  return meRoute(async (userId) => ({ consents: await listMyLiveTourismConsents(prisma, userId) }));
}
