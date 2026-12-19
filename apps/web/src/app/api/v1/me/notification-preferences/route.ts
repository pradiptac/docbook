import { prisma } from "@docbook/database";
import { getNotificationPrefs, updateNotificationPrefs } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

export async function GET() {
  return meRoute((userId) => getNotificationPrefs(prisma, userId));
}

export async function PUT(request: Request) {
  return meRoute(async (userId) =>
    updateNotificationPrefs(prisma, userId, await readJson(request)),
  );
}
