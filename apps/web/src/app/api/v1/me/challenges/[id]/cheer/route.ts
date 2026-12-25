import { prisma } from "@docbook/database";
import { cheerMember } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Plan I2: cheer another member on, once a day: `{ toUserId }`. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return meRoute(
    async (userId) => cheerMember(prisma, userId, id, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
