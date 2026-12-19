import { prisma } from "@docbook/database";
import { createCoupon, listCouponsAdmin } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Super Admin: coupons with usage stats. */
export async function GET() {
  return meRoute(async () => ({ results: await listCouponsAdmin(prisma) }), { roles: ["SUPER_ADMIN"] });
}

/** Super Admin: create a coupon. */
export async function POST(request: Request) {
  return meRoute(async (userId) => createCoupon(prisma, userId, await readJson(request)), { roles: ["SUPER_ADMIN"], status: 201 });
}
