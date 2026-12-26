import { prisma } from "@docbook/database";
import { clinicMindCare, ownedClinicIdOrThrow } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan P2: Calm mind across the owner's clinic doctors, from patients who share with their doctors: check scores, low days and sleep per doctor, calls this month by outcome and the wellbeing camp template. */
export async function GET() {
  return meRoute(
    async (userId) =>
      clinicMindCare(prisma, await ownedClinicIdOrThrow(prisma, userId)),
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}
