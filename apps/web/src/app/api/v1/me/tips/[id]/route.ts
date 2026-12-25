import { prisma } from "@docbook/database";
import { deleteOwnTip, updateOwnTip } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };
const scopeOf = (v: unknown) => (v === "clinic" ? "clinic" : "doctor");
const ROLES = ["DOCTOR", "CLINIC_OWNER", "SUPER_ADMIN"] as const;

/** Plan I1: edit a pinned tip, or send only `{ scope, active }` to switch it on or off. */
export async function PATCH(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      return updateOwnTip(prisma, userId, scopeOf(b.scope), id, b);
    },
    { roles: [...ROLES] },
  );
}

/** Remove a pinned tip (`?scope=clinic` for a clinic tip). */
export async function DELETE(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const scope = scopeOf(new URL(request.url).searchParams.get("scope"));
  return meRoute((userId) => deleteOwnTip(prisma, userId, scope, id), {
    roles: [...ROLES],
  });
}
