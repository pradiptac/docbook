import { prisma } from "@docbook/database";
import { addVisitQuestion, listVisitQuestions } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Questions for the next visit with this visit's doctor. */
export async function GET(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => listVisitQuestions(prisma, userId, id), {
    roles: ["PATIENT"],
  });
}

/** Add a question: `{ text }`. */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  const body = await readJson(request);
  return meRoute((userId) => addVisitQuestion(prisma, userId, id, body.text), {
    roles: ["PATIENT"],
    status: 201,
  });
}
