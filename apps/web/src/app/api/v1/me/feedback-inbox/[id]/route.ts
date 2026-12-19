import { prisma } from "@docbook/database";
import { markFeedbackHandled } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Owner or doctor marks low feedback as handled: `{ scope: "clinic" | "doctor", note? }`. */
export async function PATCH(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      const scope = b.scope === "doctor" ? "doctor" : "clinic";
      return markFeedbackHandled(prisma, userId, scope, id, typeof b.note === "string" ? b.note : null);
    },
    { roles: ["DOCTOR", "CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}
