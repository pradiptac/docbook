import { prisma } from "@docbook/database";
import { consultMessageSchema } from "@docbook/validation";
import { AuthorizationError, postConsultMessage } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Send a text message in the consult (while active, or in the free follow-up window). */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(async (userId) => {
    const parsed = consultMessageSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      throw new AuthorizationError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Write a message first.", 400);
    }
    return postConsultMessage(prisma, userId, id, parsed.data.body);
  });
}
