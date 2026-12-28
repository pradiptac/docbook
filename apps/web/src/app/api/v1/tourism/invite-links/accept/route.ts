import { prisma } from "@docbook/database";
import { acceptTourismInviteLink } from "@docbook/business-logic";
import { tourismInviteTokenSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

/** Accept an invitation link as the signed-in person. Works once, and starts without health details. */
export async function POST(request: Request) {
  return tourismRoute(
    async (userId) => acceptTourismInviteLink(prisma, userId, (await tourismBody(request, tourismInviteTokenSchema)).token),
    { inPerson: true, limit: { key: "open-link", perHour: 30 } },
  );
}
