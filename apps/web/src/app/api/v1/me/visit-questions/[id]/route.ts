import { prisma } from "@docbook/database";
import {
  deleteVisitQuestion,
  setVisitQuestionDone,
} from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Tick a question off (or back on): `{ done: boolean }`. */
export async function PATCH(request: Request, context: Ctx) {
  const { id } = await context.params;
  const body = await readJson(request);
  return meRoute(
    (userId) => setVisitQuestionDone(prisma, userId, id, body.done === true),
    { roles: ["PATIENT"] },
  );
}

export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => deleteVisitQuestion(prisma, userId, id), {
    roles: ["PATIENT"],
  });
}
