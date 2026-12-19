import { prisma } from "@docbook/database";
import { queueProductUpdate } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Super Admin: queue a product update to doctors and clinics who opted in. */
export async function POST(request: Request) {
  return meRoute(async (userId) => queueProductUpdate(prisma, userId, await readJson(request)), { roles: ["SUPER_ADMIN"], status: 202 });
}
