import { prisma } from "@docbook/database";
import { countOpenRefills, listDoctorRefills } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Refill requests addressed to the signed-in doctor, open ones first. */
export async function GET() {
  return meRoute(
    async (userId) => ({
      open: await countOpenRefills(prisma, userId),
      results: await listDoctorRefills(prisma, userId),
    }),
    { roles: ["DOCTOR"] },
  );
}
