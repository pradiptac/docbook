import { prisma } from "@docbook/database";
import { getMyProfileExtras, updateMyProfileExtras } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** The signed-in doctor's profile details: education, experience, memberships, awards and FAQs. */
export async function GET() {
  return meRoute((userId) => getMyProfileExtras(prisma, userId), { roles: ["DOCTOR", "SUPER_ADMIN"] });
}

/** Replace the doctor's profile details (every list is replaced; up to 5 FAQs). */
export async function PUT(request: Request) {
  return meRoute(async (userId) => updateMyProfileExtras(prisma, userId, await readJson(request)), {
    roles: ["DOCTOR", "SUPER_ADMIN"],
  });
}
