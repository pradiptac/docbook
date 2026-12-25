import { prisma } from "@docbook/database";
import { answerQuiz } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan I1: answer this week's quiz. `{ tipId, choice: boolean, lang? }`; answering earns care points once. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => answerQuiz(prisma, userId, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
