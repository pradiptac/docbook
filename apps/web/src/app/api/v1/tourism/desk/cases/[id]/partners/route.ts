import { prisma } from "@docbook/database";
import { searchTourismPartners } from "@docbook/business-logic";
import { tourismPartnerSearchSchema } from "@docbook/validation";
import { checked, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** Coordinators: approved travel partners by type, city and language, and the cities where there are any. */
export async function GET(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) =>
      searchTourismPartners(
        prisma,
        userId,
        id,
        checked(
          tourismPartnerSearchSchema,
          Object.fromEntries(new URL(request.url).searchParams),
        ),
      ),
    { inPerson: true, limit: { key: "partner-search", perHour: 600 } },
  );
}
