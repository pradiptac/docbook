import { prisma } from "@docbook/database";
import { getDoctorVisitPolicy, updateDoctorVisitPolicy } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

export async function GET() {
  return meRoute((userId) => getDoctorVisitPolicy(prisma, userId), { roles: ["DOCTOR", "SUPER_ADMIN"] });
}

export async function PUT(request: Request) {
  return meRoute(async (userId) => updateDoctorVisitPolicy(prisma, userId, await readJson(request)), {
    roles: ["DOCTOR", "SUPER_ADMIN"],
  });
}
