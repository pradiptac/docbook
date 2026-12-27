import { prisma } from "@docbook/database";
import { previewTourismInviteLink } from "@docbook/business-logic";
import { tourismInviteTokenSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

/** Who sent an invitation link: a first name and the role, nothing about the trip. */
export async function POST(request: Request) {
  return tourismRoute(
    async (userId) => previewTourismInviteLink(prisma, userId, (await tourismBody(request, tourismInviteTokenSchema)).token),
    { limit: { key: "open-link", perHour: 30 } },
  );
}
