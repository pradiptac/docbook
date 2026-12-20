import { prisma } from "@docbook/database";
import { updateLabSettings } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Lab staff: home collection pincodes, collection fee (paise) and booking notice hours. */
export async function PUT(request: Request) {
  return meRoute(async (userId) => updateLabSettings(prisma, userId, await readJson(request)));
}
