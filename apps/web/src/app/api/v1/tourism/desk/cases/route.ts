import { prisma } from "@docbook/database";
import { countTourismQueue, listTourismCasesForStaff } from "@docbook/business-logic";
import { tourismQueueQuerySchema } from "@docbook/validation";
import { checked, tourismRoute } from "@/lib/tourism-route";

/** Coordinator desk queue: `view` (unassigned, mine, urgent, overdue, open, closed), `search` by reference, `cursor`, `limit`, with a count per view. Super Admins see every case, a coordinator their own; others get not-found. */
export async function GET(request: Request) {
  return tourismRoute(async (userId) => {
    const query = checked(tourismQueueQuerySchema, Object.fromEntries(new URL(request.url).searchParams));
    const [page, queue] = await Promise.all([
      listTourismCasesForStaff(prisma, userId, query),
      countTourismQueue(prisma, userId),
    ]);
    return { ...page, ...queue };
  });
}
