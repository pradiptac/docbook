import { prisma } from "@docbook/database";
import { getFeedbackRequest, submitFeedback } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => getFeedbackRequest(prisma, userId, id));
}

/** `{ score: 0–10, comment? }` */
export async function PUT(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(async (userId) => {
    const b = await readJson(request);
    return submitFeedback(prisma, userId, id, {
      score: Number(b.score),
      comment: typeof b.comment === "string" ? b.comment : null,
    });
  });
}
