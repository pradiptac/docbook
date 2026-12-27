import { prisma } from "@docbook/database";
import { listTourismCoordinators } from "@docbook/business-logic";
import { tourismRoute } from "@/lib/tourism-route";

/** Super Admin: everyone who can take a case, with how many open cases they have. */
export async function GET() {
  return tourismRoute(async (userId) => ({ coordinators: await listTourismCoordinators(prisma, userId) }));
}
