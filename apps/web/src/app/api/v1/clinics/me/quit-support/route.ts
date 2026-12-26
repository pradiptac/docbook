import { prisma } from "@docbook/database";
import { clinicQuitCare, ownedClinicIdOrThrow } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan N2: people trying to quit tobacco across the owner's clinic doctors: quit rates at 30 and 90 days per doctor, calls this month by outcome and the quit tobacco camp template. */
export async function GET() {
  return meRoute(
    async (userId) =>
      clinicQuitCare(prisma, await ownedClinicIdOrThrow(prisma, userId)),
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}
