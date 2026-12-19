import { prisma } from "@docbook/database";
import { withdrawDoctorArticle } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Take a submitted article back to keep editing. */
export async function POST(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return meRoute((userId) => withdrawDoctorArticle(prisma, userId, id), { roles: ["DOCTOR"] });
}
