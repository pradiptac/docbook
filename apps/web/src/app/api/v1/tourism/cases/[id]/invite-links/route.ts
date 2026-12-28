import { prisma } from "@docbook/database";
import { createTourismInviteLink, listTourismInviteLinks } from "@docbook/business-logic";
import { tourismInviteLinkSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** The patient's invitation links and their state. The secret part is never returned again. */
export async function GET(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(async (userId) => ({ links: await listTourismInviteLinks(prisma, userId, id) }));
}

/** Create a single-use invitation link, valid for 7 days. `path` is returned once; share it as it is. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) => {
      const link = await createTourismInviteLink(prisma, userId, id, await tourismBody(request, tourismInviteLinkSchema));
      // In the fragment, so it reaches no server log, Referer or analytics.
      return { id: link.id, expiresAt: link.expiresAt, path: `/invite/trip#${link.token}` };
    },
    { status: 201, inPerson: true, limit: { key: "link", perHour: 10 } },
  );
}
