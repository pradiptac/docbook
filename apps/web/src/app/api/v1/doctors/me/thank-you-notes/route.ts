import { prisma } from "@docbook/database";
import { doctorThankYous, setShowThankYous } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Notes patients sent you. Opening the list marks them read. */
export async function GET() {
  return meRoute((userId) => doctorThankYous(prisma, userId), {
    roles: ["DOCTOR"],
  });
}

/** Show notes on your public profile: `{ enabled: boolean }`. */
export async function PATCH(request: Request) {
  const body = await readJson(request);
  return meRoute(
    (userId) => setShowThankYous(prisma, userId, body.enabled === true),
    { roles: ["DOCTOR"] },
  );
}
