import { prisma } from "@docbook/database";
import { closeWeekCard } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan I4: close the "Your week" card on Home: `{ start }` (the Monday, yyyy-mm-dd). */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => closeWeekCard(prisma, userId, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
