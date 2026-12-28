import { prisma } from "@docbook/database";
import { getTourismCase, listTourismConsentStatus, listTourismMembers, listTourismNotes, updateTourismDesk } from "@docbook/business-logic";
import { tourismDeskSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** Staff view of a case: details, full timeline, helpers, staff notes and the state of record sharing (never which records). Audited once a day per person. */
export async function GET(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(async (userId) => {
    // First: it refuses anyone who is not staff on this case.
    const notes = await listTourismNotes(prisma, userId, id);
    const [found, members, consents] = await Promise.all([
      getTourismCase(prisma, userId, id),
      listTourismMembers(prisma, userId, id),
      listTourismConsentStatus(prisma, userId, id),
    ]);
    return { case: found, members, notes, consents };
  });
}

/** Staff: set the next step (the patient sees it), its due date and the urgent flag. */
export async function PATCH(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) => updateTourismDesk(prisma, userId, id, await tourismBody(request, tourismDeskSchema)),
    { limit: { key: "desk", perHour: 300 } },
  );
}
