import { prisma } from "@docbook/database";
import { submitDoctorArticle } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Send the draft to the editors for review (verified doctors only). */
export async function POST(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return meRoute((userId) => submitDoctorArticle(prisma, userId, id), { roles: ["DOCTOR"] });
}
