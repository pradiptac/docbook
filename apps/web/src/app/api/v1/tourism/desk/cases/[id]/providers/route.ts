import { prisma } from "@docbook/database";
import { searchTourismProviders } from "@docbook/business-logic";
import { tourismProviderQuerySchema } from "@docbook/validation";
import { checked, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** Staff: verified doctors, clinics or partner labs to ask: kind (DOCTOR, CLINIC, LAB) and q, part of the name (2 letters or more). */
export async function GET(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) => {
      const { kind, q } = checked(tourismProviderQuerySchema, Object.fromEntries(new URL(request.url).searchParams));
      return { providers: await searchTourismProviders(prisma, userId, id, kind, q) };
    },
    { limit: { key: "providers", perHour: 300 } },
  );
}
