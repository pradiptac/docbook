import { prisma } from "@docbook/database";
import { listLabsAdmin } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Super Admin: clinics with their partner lab flag, test counts and orders. */
export async function GET() {
  return meRoute(() => listLabsAdmin(prisma), { roles: ["SUPER_ADMIN"] });
}
