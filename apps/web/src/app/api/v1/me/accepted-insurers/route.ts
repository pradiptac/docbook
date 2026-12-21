import { prisma } from "@docbook/database";
import { getDoctorAcceptedInsurerIds, setDoctorAcceptedInsurers } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** The signed-in doctor's accepted insurers (InsuranceProvider ids). */
export async function GET() {
  return meRoute(async (userId) => ({ insurerIds: await getDoctorAcceptedInsurerIds(prisma, userId) }), {
    roles: ["DOCTOR"],
  });
}

export async function PUT(request: Request) {
  return meRoute(
    async (userId) => ({ insurerIds: await setDoctorAcceptedInsurers(prisma, userId, await readJson(request)) }),
    { roles: ["DOCTOR"] },
  );
}
