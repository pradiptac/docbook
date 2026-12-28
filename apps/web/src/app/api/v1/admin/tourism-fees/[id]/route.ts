import { prisma } from "@docbook/database";
import { resolveTourismFeeRefund } from "@docbook/business-logic";
import { tourismFeeRefundSchema } from "@docbook/validation";
import { meRoute, readJson } from "@/lib/me-route";
import { checked } from "@/lib/tourism-route";

/** Super Admin: send a failed coordination fee refund again, or record that it did go back. Works with medical tourism off. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return meRoute(async (userId) => resolveTourismFeeRefund(prisma, userId, id, checked(tourismFeeRefundSchema, await readJson(request)).action), {
    roles: ["SUPER_ADMIN"],
  });
}
