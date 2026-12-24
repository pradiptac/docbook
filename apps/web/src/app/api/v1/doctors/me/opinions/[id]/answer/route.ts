import { prisma } from "@docbook/database";
import { answerOpinion } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Send your written answer. Body: `answer`, `suggestVisit` (boolean). */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  const body = await readJson(request);
  return meRoute((userId) => answerOpinion(prisma, userId, id, body), {
    roles: ["DOCTOR"],
  });
}
