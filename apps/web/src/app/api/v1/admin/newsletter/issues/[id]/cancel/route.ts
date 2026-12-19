import { prisma } from "@docbook/database";
import { cancelNewsletterIssue } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Super Admin: cancel a send that hasn't started. */
export async function POST(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return meRoute(() => cancelNewsletterIssue(prisma, id), { roles: ["SUPER_ADMIN"] });
}
