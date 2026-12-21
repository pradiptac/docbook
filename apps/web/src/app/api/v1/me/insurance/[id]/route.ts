import { prisma } from "@docbook/database";
import { deleteMyInsurance, updateMyInsurance } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Owner only: the policy must belong to the signed-in patient. */
export async function PATCH(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return meRoute(async (userId) => updateMyInsurance(prisma, userId, id, await readJson(request)));
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return meRoute(
    async (userId) => {
      await deleteMyInsurance(prisma, userId, id);
      return { ok: true };
    },
  );
}
