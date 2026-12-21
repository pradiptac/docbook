import { prisma } from "@docbook/database";
import {
  AuthorizationError,
  getClinicAcceptedInsurerIds,
  getMemberClinic,
  getOwnedClinic,
  setClinicAcceptedInsurers,
} from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Insurers accepted by the signed-in user's clinic. Staff may read; owners may change. */
export async function GET() {
  return meRoute(
    async (userId) => {
      const clinic = await getMemberClinic(prisma, userId);
      if (!clinic) throw new AuthorizationError("NOT_FOUND", "Clinic not found.", 404);
      return { insurerIds: await getClinicAcceptedInsurerIds(prisma, clinic.id) };
    },
    { roles: ["CLINIC_OWNER", "CLINIC_STAFF"] },
  );
}

export async function PUT(request: Request) {
  return meRoute(
    async (userId) => {
      const clinic = await getOwnedClinic(prisma, userId);
      if (!clinic) throw new AuthorizationError("NOT_FOUND", "Clinic not found.", 404);
      return { insurerIds: await setClinicAcceptedInsurers(prisma, clinic.id, await readJson(request)) };
    },
    { roles: ["CLINIC_OWNER"] },
  );
}
