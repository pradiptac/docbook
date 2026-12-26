import { prisma } from "@docbook/database";
import { clinicHomePlans, ownedClinicIdOrThrow } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan L3: home exercise and diet plans set by the owner's clinic doctors: totals, a per-doctor split and each plan's days logged (quiet plans first). */
export async function GET() {
  return meRoute(
    async (userId) =>
      clinicHomePlans(prisma, await ownedClinicIdOrThrow(prisma, userId)),
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}
