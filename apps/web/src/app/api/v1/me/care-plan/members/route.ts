import { prisma } from "@docbook/database";
import { setCarePlanMembers } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Choose which family members my care plan covers: `{ memberIds }`. */
export async function PUT(request: Request) {
  return meRoute(async (userId) => setCarePlanMembers(prisma, userId, await readJson(request)));
}
