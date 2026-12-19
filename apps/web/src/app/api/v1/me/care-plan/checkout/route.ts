import { prisma } from "@docbook/database";
import { createCarePlanCheckout } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Buy a care plan `{ planCode, idempotencyKey }`: a recurring gateway subscription; pay it at /pay/{paymentId}. */
export async function POST(request: Request) {
  return meRoute(async (userId) => createCarePlanCheckout(prisma, userId, await readJson(request)), { status: 201 });
}
