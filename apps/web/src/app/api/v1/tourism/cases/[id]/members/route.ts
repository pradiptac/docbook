import { prisma } from "@docbook/database";
import { inviteTourismMember, listTourismMembers } from "@docbook/business-logic";
import { tourismInviteSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** Helpers on a trip request: for the patient, those who have accepted at some point; for staff, everyone. */
export async function GET(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(async (userId) => ({ members: await listTourismMembers(prisma, userId, id) }));
}

/** Invite a helper by Indian mobile number. The answer is the same whether or not the number has an account. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) => inviteTourismMember(prisma, userId, id, await tourismBody(request, tourismInviteSchema)),
    { inPerson: true, limit: { key: "invite", perHour: 10 } },
  );
}
