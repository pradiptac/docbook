import { prisma } from "@docbook/database";
import { challengeCheckIn } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Plan I2: tick off today (or `{ day: "yesterday" }`); `{ undo: true }` takes it back. Finishing earns care points. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return meRoute(
    async (userId) =>
      challengeCheckIn(prisma, userId, id, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
