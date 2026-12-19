import { prisma } from "@docbook/database";
import { getInstantConsultSettings, updateInstantConsultSettings } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Doctor: opt-in, online state, hours, minimum price and free follow-up days. */
export async function GET() {
  return meRoute((userId) => getInstantConsultSettings(prisma, userId), { roles: ["DOCTOR"] });
}

/** Change any of `enabled`, `onlineHours` (0 = offline), `startMin`, `endMin`, `minFeePaise`, `followUpFreeDays`. */
export async function PUT(request: Request) {
  return meRoute(async (userId) => updateInstantConsultSettings(prisma, userId, await readJson(request)), {
    roles: ["DOCTOR"],
  });
}
