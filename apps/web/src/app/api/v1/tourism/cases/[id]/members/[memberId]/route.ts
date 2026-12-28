import { prisma } from "@docbook/database";
import { removeTourismMember, setTourismMemberAccess } from "@docbook/business-logic";
import { tourismMemberAccessSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string; memberId: string }> };

/** Let a helper see the health details of the request, or stop it. */
export async function PATCH(request: Request, ctx: Ctx) {
  const { id, memberId } = await ctx.params;
  return tourismRoute(
    async (userId) => {
      const { seesDocuments } = await tourismBody(request, tourismMemberAccessSchema);
      return setTourismMemberAccess(prisma, userId, id, memberId, seesDocuments);
    },
    { inPerson: true, limit: { key: "member", perHour: 60 } },
  );
}

/** Remove a helper. Their access ends at once. */
export async function DELETE(_request: Request, ctx: Ctx) {
  const { id, memberId } = await ctx.params;
  return tourismRoute((userId) => removeTourismMember(prisma, userId, id, memberId), { inPerson: true });
}
