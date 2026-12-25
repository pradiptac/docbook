import { prisma } from "@docbook/database";
import { markTipHelpful } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan I1: "Was this helpful?" on a tip you were shown. `{ tipId, helpful: boolean | null }` */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => markTipHelpful(prisma, userId, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
