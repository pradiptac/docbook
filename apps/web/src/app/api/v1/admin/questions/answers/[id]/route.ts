import { prisma } from "@docbook/database";
import { AuthorizationError, moderateHealthAnswer } from "@docbook/business-logic";
import { moderateAnswerSchema } from "@docbook/validation";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Super Admin: hide or show a doctor's answer (`{ status: "HIDDEN" | "PUBLISHED" }`). */
export async function PATCH(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return meRoute(
    async (userId) => {
      const parsed = moderateAnswerSchema.safeParse(await readJson(request));
      if (!parsed.success) throw new AuthorizationError("VALIDATION_ERROR", "Choose HIDDEN or PUBLISHED.", 400);
      return moderateHealthAnswer(prisma, userId, id, parsed.data.status);
    },
    { roles: ["SUPER_ADMIN"] },
  );
}
