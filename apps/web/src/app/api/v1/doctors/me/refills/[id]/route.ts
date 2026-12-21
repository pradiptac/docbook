import { prisma } from "@docbook/database";
import { AuthorizationError, respondToRefill } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** `{ decision: "APPROVED" | "DECLINED", note? }`. A note is required to decline. Own requests only. */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      const decision = String(b.decision ?? "");
      if (decision !== "APPROVED" && decision !== "DECLINED") {
        throw new AuthorizationError("VALIDATION_ERROR", "Approve or decline the request.", 400);
      }
      return respondToRefill(prisma, userId, id, {
        decision,
        note: typeof b.note === "string" ? b.note : null,
      });
    },
    { roles: ["DOCTOR"] },
  );
}
