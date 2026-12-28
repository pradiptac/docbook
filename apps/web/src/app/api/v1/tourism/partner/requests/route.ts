import { prisma } from "@docbook/database";
import { listTourismRequestsForPartner } from "@docbook/business-logic";
import { tourismRoute } from "@/lib/tourism-route";

/** Approved travel partners: the requests patients sent them, with their own questions, quote and progress, and what they recorded on earlier ones. */
export async function GET() {
  return tourismRoute(
    (userId) => listTourismRequestsForPartner(prisma, userId),
    { inPerson: true },
  );
}
