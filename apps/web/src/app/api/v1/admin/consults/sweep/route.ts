import { prisma } from "@docbook/database";
import { expireInstantConsults } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Super Admin: run the accept-timeout sweep now (the worker runs it every minute). */
export async function POST() {
  return meRoute(() => expireInstantConsults(prisma), { roles: ["SUPER_ADMIN"] });
}
