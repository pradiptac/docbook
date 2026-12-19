import { prisma } from "@docbook/database";
import { saveReachPackage } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Super Admin: edit a views package. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return meRoute(async (userId) => saveReachPackage(prisma, userId, id, await readJson(request)), { roles: ["SUPER_ADMIN"] });
}
