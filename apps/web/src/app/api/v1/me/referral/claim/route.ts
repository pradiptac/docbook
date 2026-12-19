import { prisma } from "@docbook/database";
import { claimReferral } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** A new patient enters a friend's invite code: `{ code }`. */
export async function POST(request: Request) {
  return meRoute(async (userId) => claimReferral(prisma, userId, (await readJson(request)).code));
}
