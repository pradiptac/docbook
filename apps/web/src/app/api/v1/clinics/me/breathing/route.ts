import { prisma } from "@docbook/database";
import {
  clinicBreatheCare,
  ownedClinicIdOrThrow,
} from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan O2: patients with a breathing plan across the owner's clinic doctors: control, red days and reviews per doctor, calls this month by outcome and the breathing camp template. */
export async function GET() {
  return meRoute(
    async (userId) =>
      clinicBreatheCare(prisma, await ownedClinicIdOrThrow(prisma, userId)),
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}
