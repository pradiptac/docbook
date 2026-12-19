import { prisma } from "@docbook/database";
import { listCouponRedemptions } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Super Admin: recent uses of one coupon. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return meRoute(async () => ({ results: await listCouponRedemptions(prisma, id) }), { roles: ["SUPER_ADMIN"] });
}
