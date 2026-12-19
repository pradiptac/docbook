import { prisma } from "@docbook/database";
import { sendQueuedNewsletter } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Super Admin: send the next batch of queued newsletter email now (the worker also does this every few minutes). */
export async function POST() {
  return meRoute(async () => ({ sent: await sendQueuedNewsletter(prisma) }), { roles: ["SUPER_ADMIN"] });
}
