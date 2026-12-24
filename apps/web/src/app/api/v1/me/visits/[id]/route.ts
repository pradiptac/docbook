import { prisma } from "@docbook/database";
import { answerFeeling, queuePosition, visitSummary } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Visit summary; `?queue=1` returns only the live queue position for today. */
export async function GET(request: Request, context: Ctx) {
  const { id } = await context.params;
  const queueOnly = new URL(request.url).searchParams.get("queue") === "1";
  return meRoute(async (userId) =>
    queueOnly ? { queue: await queuePosition(prisma, userId, id) } : visitSummary(prisma, userId, id),
  );
}

/** After-visit check-in: `{ feeling: "better" | "same" | "worse" }`. */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(async (userId) => {
    const b = await readJson(request);
    return answerFeeling(prisma, userId, id, String(b.feeling ?? ""), typeof b.note === "string" ? b.note : null);
  });
}
