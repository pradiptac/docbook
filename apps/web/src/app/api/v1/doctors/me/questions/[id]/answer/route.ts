import { prisma } from "@docbook/database";
import { answerHealthQuestion } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Answer a question (or edit your answer). Verified doctors in the question's speciality only. */
export async function PUT(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return meRoute(async (userId) => answerHealthQuestion(prisma, userId, id, await readJson(request)), { roles: ["DOCTOR"] });
}
