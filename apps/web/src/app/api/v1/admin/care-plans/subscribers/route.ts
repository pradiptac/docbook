import { prisma } from "@docbook/database";
import { listCarePlanSubscribers } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Super Admin: care plan subscribers, `?planId=` for one plan. */
export async function GET(request: Request) {
  const planId = new URL(request.url).searchParams.get("planId");
  return meRoute(async () => ({ results: await listCarePlanSubscribers(prisma, planId) }), { roles: ["SUPER_ADMIN"] });
}
