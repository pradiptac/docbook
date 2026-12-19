import { prisma } from "@docbook/database";
import { listMyQuestions } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** The signed-in patient's own questions with their status. */
export async function GET() {
  return meRoute(async (userId) => ({ items: await listMyQuestions(prisma, userId) }));
}
