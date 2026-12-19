import { prisma } from "@docbook/database";
import { listCarePlansAdmin, upsertCarePlan } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Super Admin: patient care plans with live subscriber counts and payout totals. */
export async function GET() {
  return meRoute(() => listCarePlansAdmin(prisma), { roles: ["SUPER_ADMIN"] });
}

/** Super Admin: create a care plan. */
export async function POST(request: Request) {
  return meRoute(async (userId) => upsertCarePlan(prisma, userId, null, await readJson(request)), { roles: ["SUPER_ADMIN"], status: 201 });
}
