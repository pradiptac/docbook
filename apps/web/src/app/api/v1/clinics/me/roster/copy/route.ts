import { prisma } from "@docbook/database";
import { copyPreviousWeek } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** `{ weekStart }`: copy the week before into this one. */
export async function POST(request: Request) {
  return meRoute(async (userId) => copyPreviousWeek(prisma, userId, String((await readJson(request)).weekStart ?? "")), {
    roles: ["CLINIC_OWNER", "SUPER_ADMIN"],
  });
}
