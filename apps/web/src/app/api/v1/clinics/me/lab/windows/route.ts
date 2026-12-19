import { prisma } from "@docbook/database";
import { replaceLabWindows } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Lab staff: replace the weekly home collection and lab visit windows `{ windows }`. */
export async function PUT(request: Request) {
  return meRoute(async (userId) => replaceLabWindows(prisma, userId, await readJson(request)));
}
