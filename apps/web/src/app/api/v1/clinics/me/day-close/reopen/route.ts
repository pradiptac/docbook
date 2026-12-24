import { prisma } from "@docbook/database";
import { reopenDay } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Owner only: reopen a closed day so entries can be corrected. Body: `date`. */
export async function POST(request: Request) {
  const body = await readJson(request);
  return meRoute((userId) => reopenDay(prisma, userId, body), {
    roles: ["CLINIC_OWNER", "CLINIC_STAFF"],
  });
}
