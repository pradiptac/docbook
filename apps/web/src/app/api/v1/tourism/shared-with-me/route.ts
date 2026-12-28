import { prisma } from "@docbook/database";
import { listTourismRecordsForDoctor } from "@docbook/business-logic";
import { tourismRoute } from "@/lib/tourism-route";

/** Doctor: records patients share with me for travel care now, by name or through my clinic. Open one at its `url`. */
export async function GET() {
  return tourismRoute(async (userId) => ({ shared: await listTourismRecordsForDoctor(prisma, userId) }), { inPerson: true });
}
