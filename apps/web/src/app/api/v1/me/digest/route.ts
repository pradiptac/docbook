import { prisma } from "@docbook/database";
import { setDigestEmail } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Turn the weekly / daily summary email on or off: `{ on: boolean }`. */
export async function PUT(request: Request) {
  return meRoute(async (userId) => setDigestEmail(prisma, userId, (await readJson(request)).on !== false));
}
