import { prisma } from "@docbook/database";
import { answerReportReview } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Answer: `{ verdict: normal | discuss | change_medicine | repeat_test, reply? }`. */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  const b = await readJson(request);
  return meRoute(
    (userId) =>
      answerReportReview(prisma, userId, id, {
        verdict: String(b.verdict ?? ""),
        reply: typeof b.reply === "string" ? b.reply : null,
      }),
    { roles: ["DOCTOR"] },
  );
}
