import { prisma } from "@docbook/database";
import { moderateHealthQuestion } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Super Admin: approve, reject (with a reason) or restore a question, and/or edit its text and speciality. */
export async function PATCH(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return meRoute(async (userId) => moderateHealthQuestion(prisma, userId, id, await readJson(request)), { roles: ["SUPER_ADMIN"] });
}
