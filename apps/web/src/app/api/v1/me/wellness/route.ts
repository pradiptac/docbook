import { prisma } from "@docbook/database";
import { getWellnessReminders, updateWellnessReminders } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Water, movement and checkup reminders with quiet hours. */
export async function GET() {
  return meRoute((userId) => getWellnessReminders(prisma, userId));
}

/** Save wellness reminder settings (all off by default). */
export async function PUT(request: Request) {
  return meRoute(async (userId) => updateWellnessReminders(prisma, userId, await readJson(request)));
}
