import { prisma } from "@docbook/database";
import { withdrawReportReview } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Take back a request the doctor has not answered yet. */
export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => withdrawReportReview(prisma, userId, id));
}
