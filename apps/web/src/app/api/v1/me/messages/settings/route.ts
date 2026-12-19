import { prisma } from "@docbook/database";
import { getMessageSettings, updateMessageSettings } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

export async function GET() {
  return meRoute((userId) => getMessageSettings(prisma, userId), { roles: ["DOCTOR", "SUPER_ADMIN"] });
}

/** `{ enabled?, windowDays?, hours? }` */
export async function PUT(request: Request) {
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      return updateMessageSettings(prisma, userId, {
        enabled: typeof b.enabled === "boolean" ? b.enabled : undefined,
        windowDays: b.windowDays == null ? undefined : Number(b.windowDays),
        hours: typeof b.hours === "string" ? b.hours : b.hours === null ? null : undefined,
      });
    },
    { roles: ["DOCTOR", "SUPER_ADMIN"] },
  );
}
