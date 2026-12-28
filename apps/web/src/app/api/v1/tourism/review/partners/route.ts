import { prisma } from "@docbook/database";
import { listTourismPartnersForReview } from "@docbook/business-logic";
import { tourismPartnerReviewQuerySchema } from "@docbook/validation";
import { checked, tourismRoute } from "@/lib/tourism-route";

/** Super Admins: travel businesses by status (SUBMITTED by default), with counts. */
export async function GET(request: Request) {
  return tourismRoute(
    async (userId) => {
      const { status } = checked(
        tourismPartnerReviewQuerySchema,
        Object.fromEntries(new URL(request.url).searchParams),
      );
      return listTourismPartnersForReview(prisma, userId, status);
    },
    { inPerson: true },
  );
}
