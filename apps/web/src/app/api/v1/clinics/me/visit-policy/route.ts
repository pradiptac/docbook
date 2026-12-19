import { prisma } from "@docbook/database";
import { getClinicVisitPolicy, updateClinicVisitPolicy } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

export async function GET() {
  return meRoute((userId) => getClinicVisitPolicy(prisma, userId), {
    roles: ["CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"],
  });
}

export async function PUT(request: Request) {
  return meRoute(async (userId) => updateClinicVisitPolicy(prisma, userId, await readJson(request)), {
    roles: ["CLINIC_OWNER", "SUPER_ADMIN"],
  });
}
