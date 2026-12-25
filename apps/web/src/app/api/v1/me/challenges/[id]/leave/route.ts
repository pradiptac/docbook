import { prisma } from "@docbook/database";
import { leaveChallenge } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Plan I2: leave a challenge. */
export async function POST(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return meRoute((userId) => leaveChallenge(prisma, userId, id), {
    roles: ["PATIENT"],
  });
}
