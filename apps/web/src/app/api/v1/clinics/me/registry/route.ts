import { prisma } from "@docbook/database";
import { clinicRegistry } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  return meRoute(
    (userId) => clinicRegistry(prisma, userId, { q: sp.get("q") ?? undefined, page: Number(sp.get("page") ?? 1) || 1 }),
    { roles: ["CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"] },
  );
}
