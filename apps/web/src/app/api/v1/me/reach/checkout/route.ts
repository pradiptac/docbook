import { prisma } from "@docbook/database";
import { createReachCheckout } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Doctor: buy a sponsored views package `{ packageId, idempotencyKey }`; pay at /pay/{payment.id}. */
export async function POST(request: Request) {
  return meRoute(async (userId) => createReachCheckout(prisma, userId, await readJson(request)), { roles: ["DOCTOR"], status: 201 });
}
