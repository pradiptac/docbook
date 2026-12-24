import { prisma } from "@docbook/database";
import {
  adherenceForVisit,
  labTrendsForVisit,
  programsForVisit,
} from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** For the consult screen: medicine adherence, health programmes and lab trends of the visit's patient. */
export async function GET(request: Request) {
  const appointmentId =
    new URL(request.url).searchParams.get("appointmentId") ?? "";
  return meRoute(
    async (userId) => {
      const [adherence, programs, labs] = await Promise.all([
        adherenceForVisit(prisma, userId, appointmentId),
        programsForVisit(prisma, userId, appointmentId),
        labTrendsForVisit(prisma, userId, appointmentId),
      ]);
      return { adherence, programs, labs };
    },
    { roles: ["DOCTOR"] },
  );
}
