import { prisma } from "@docbook/database";
import { listHealthProfiles, saveHealthProfile } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Allergies, sex, date of birth and pregnancy for you and each family member. */
export async function GET() {
  return meRoute(
    (userId) =>
      listHealthProfiles(prisma, userId).then((people) => ({ people })),
    {
      roles: ["PATIENT"],
    },
  );
}

/** Save one person's facts: `{ familyMemberId?, allergies?, sex?, dateOfBirth?, pregnancy? }`. */
export async function PUT(request: Request) {
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      const member =
        typeof b.familyMemberId === "string" && b.familyMemberId
          ? b.familyMemberId
          : null;
      return saveHealthProfile(prisma, userId, userId, member, b);
    },
    { roles: ["PATIENT"] },
  );
}
