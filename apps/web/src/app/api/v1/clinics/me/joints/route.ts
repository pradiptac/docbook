import { prisma } from "@docbook/database";
import { clinicJointCare, ownedClinicIdOrThrow } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan R2: Easy joints across the owner's clinic doctors: average pain, warning signs, pain going up, reviews due and exercise days per doctor, calls this month by outcome and the joint and back care camp template. */
export async function GET() {
  return meRoute(
    async (userId) =>
      clinicJointCare(prisma, await ownedClinicIdOrThrow(prisma, userId)),
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}
