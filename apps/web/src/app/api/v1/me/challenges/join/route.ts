import { prisma } from "@docbook/database";
import { joinChallenge } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan I2: join a family challenge with `{ code }`, or a doctor's or clinic's with `{ challengeId }`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => joinChallenge(prisma, userId, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
