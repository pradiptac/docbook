import { prisma } from "@docbook/database";
import { askHealthQuestion, listPublicQuestions } from "@docbook/business-logic";
import { publicQuestionQuerySchema } from "@docbook/validation";
import { meRoute, readJson } from "@/lib/me-route";
import { limitByIp, publicRoute } from "@/lib/public-route";

/** Public: answered health questions, newest first. Filter by `speciality` slug or search `q`. */
export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const parsed = publicQuestionQuerySchema.safeParse(Object.fromEntries(sp));
  const query = parsed.success ? parsed.data : { page: 1 };
  return publicRoute(() => listPublicQuestions(prisma, query), { headers: { "cache-control": "public, max-age=60" } });
}

/**
 * Ask a public health question (signed in). It is moderated before doctors
 * see it. The answer says whether emergency words were found. Daily limit per
 * patient (Settings), plus a per-IP burst limit.
 */
export async function POST(request: Request) {
  const limited = await limitByIp(request, "qa-ask", 10, 60 * 60_000);
  if (limited) return limited;
  return meRoute(async (userId) => askHealthQuestion(prisma, userId, await readJson(request)), { status: 201 });
}
