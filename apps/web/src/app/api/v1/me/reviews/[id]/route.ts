import { prisma } from "@docbook/database";
import { replyToReview } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Post or edit a public reply: `{ kind, text }`. Empty text removes it. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return meRoute(async (userId) => {
    const b = await readJson(request);
    return replyToReview(prisma, userId, {
      kind: b.kind === "clinic" ? "clinic" : "doctor",
      reviewId: id,
      text: typeof b.text === "string" ? b.text : "",
    });
  });
}
