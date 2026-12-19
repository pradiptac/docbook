import { prisma } from "@docbook/database";
import { upsertCarePlan } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Super Admin: edit a care plan (turn it off with `isActive: false`). */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return meRoute(async (userId) => upsertCarePlan(prisma, userId, id, await readJson(request)), { roles: ["SUPER_ADMIN"] });
}
