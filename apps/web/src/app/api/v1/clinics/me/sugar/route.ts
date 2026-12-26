import { prisma } from "@docbook/database";
import { clinicSugarCare, ownedClinicIdOrThrow } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan Q2: Steady sugar across the owner's clinic doctors: sugar and BP control, lows and overdue HbA1c per doctor, calls this month by outcome and the diabetes camp template. */
export async function GET() {
  return meRoute(
    async (userId) =>
      clinicSugarCare(prisma, await ownedClinicIdOrThrow(prisma, userId)),
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}
