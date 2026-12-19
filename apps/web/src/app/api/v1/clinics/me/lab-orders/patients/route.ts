import { prisma } from "@docbook/database";
import { listClinicRecentPatients } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Patients seen at the clinic recently, for the lab-order patient picker. */
export async function GET() {
  return meRoute(async (userId) => ({ patients: await listClinicRecentPatients(prisma, userId) }), {
    roles: ["CLINIC_OWNER", "SUPER_ADMIN"],
  });
}
