import { prisma } from "@docbook/database";
import { myMoments } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan I3: birthday, "one year with Dr X", seasonal and local alerts and check-ups due, for Home (`?lang=hi`). */
export async function GET(request: Request) {
  const lang =
    new URL(request.url).searchParams.get("lang") === "hi" ? "hi" : "en";
  return meRoute(
    async (userId) => ({ moments: await myMoments(prisma, userId, lang) }),
    { roles: ["PATIENT"] },
  );
}
