import { prisma } from "@docbook/database";
import { AuthorizationError, setCouponActive, updateCoupon } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Super Admin: edit a coupon's terms. */
export async function PUT(request: Request, { params }: Ctx) {
  const { id } = await params;
  return meRoute(async (userId) => updateCoupon(prisma, userId, id, await readJson(request)), { roles: ["SUPER_ADMIN"] });
}

/** Super Admin: turn a coupon on or off, `{ isActive }`. */
export async function PATCH(request: Request, { params }: Ctx) {
  const { id } = await params;
  return meRoute(
    async (userId) => {
      const body = await readJson(request);
      if (typeof body.isActive !== "boolean") throw new AuthorizationError("VALIDATION_ERROR", "Send isActive true or false.", 400);
      return setCouponActive(prisma, userId, id, body.isActive);
    },
    { roles: ["SUPER_ADMIN"] },
  );
}
