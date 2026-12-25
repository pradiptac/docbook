import { prisma } from "@docbook/database";
import { myChallenges, startChallenge } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan I2: your challenges, clinic ones you can join, challenge types and badges (`?lang=hi` for Hindi names). */
export async function GET(request: Request) {
  const lang =
    new URL(request.url).searchParams.get("lang") === "hi" ? "hi" : "en";
  return meRoute((userId) => myChallenges(prisma, userId, lang), {
    roles: ["PATIENT"],
  });
}

/** Start a family challenge: `{ templateKey, days: 7 | 21, startDate? }` (yyyy-mm-dd, within 30 days). */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => startChallenge(prisma, userId, await readJson(request)),
    { roles: ["PATIENT"], status: 201 },
  );
}
