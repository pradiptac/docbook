import { prisma } from "@docbook/database";
import { listTourismShareableRecords } from "@docbook/business-logic";
import { tourismRoute } from "@/lib/tourism-route";

/** My own health records that I can share for travel care, without those of family members. */
export async function GET() {
  return tourismRoute(async (userId) => ({ records: await listTourismShareableRecords(prisma, userId) }));
}
