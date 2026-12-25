import { prisma } from "@docbook/database";
import { simpleHome } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan H4: what the four big buttons on the Simple mode home show (next visit, clinic to call, today's doses). */
export async function GET() {
  return meRoute((userId) => simpleHome(prisma, userId), {
    roles: ["PATIENT"],
  });
}
