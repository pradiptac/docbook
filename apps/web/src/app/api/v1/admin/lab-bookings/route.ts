import { prisma } from "@docbook/database";
import { listLabBookingsAdmin } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Super Admin: lab orders across all labs (`status` filter optional). */
export async function GET(request: Request) {
  const status = new URL(request.url).searchParams.get("status");
  return meRoute(() => listLabBookingsAdmin(prisma, { status }), { roles: ["SUPER_ADMIN"] });
}
