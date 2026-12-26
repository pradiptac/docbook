import { prisma } from "@docbook/database";
import { clinicOlderCare, ownedClinicIdOrThrow } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan M3: older patients across the owner's clinic doctors: totals, falls this month, calls by outcome, a per-doctor split and who may need a call. */
export async function GET() {
  return meRoute(
    async (userId) =>
      clinicOlderCare(prisma, await ownedClinicIdOrThrow(prisma, userId)),
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}
