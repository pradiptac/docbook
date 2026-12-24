import { prisma } from "@docbook/database";
import { listEmergencyCards, saveEmergencyCard } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Emergency cards for you and each family member. */
export async function GET() {
  return meRoute(
    (userId) =>
      listEmergencyCards(prisma, userId).then((people) => ({ people })),
    { roles: ["PATIENT"] },
  );
}

/** Save one card: `{ familyMemberId?, bloodGroup?, conditions?, contacts?, notes?, enabled? }`. */
export async function PUT(request: Request) {
  const body = await readJson(request);
  return meRoute((userId) => saveEmergencyCard(prisma, userId, body), {
    roles: ["PATIENT"],
  });
}
