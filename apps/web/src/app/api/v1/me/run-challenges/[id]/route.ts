import { prisma } from "@docbook/database";
import { stopRunChallenge } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };
const scopeOf = (v: unknown) => (v === "clinic" ? "clinic" : "doctor");

/** Plan I2: stop a challenge you run (`?scope=clinic` for a clinic one). Members keep what they did. */
export async function DELETE(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const scope = scopeOf(new URL(request.url).searchParams.get("scope"));
  return meRoute((userId) => stopRunChallenge(prisma, userId, scope, id), {
    roles: ["DOCTOR", "CLINIC_OWNER", "SUPER_ADMIN"],
  });
}
