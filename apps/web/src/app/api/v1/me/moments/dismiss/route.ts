import { prisma } from "@docbook/database";
import { dismissMoment } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan I3: close a Home moment: `{ key }`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => dismissMoment(prisma, userId, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
