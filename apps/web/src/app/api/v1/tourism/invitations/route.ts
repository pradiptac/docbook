import { prisma } from "@docbook/database";
import { listMyTourismInvitations } from "@docbook/business-logic";
import { tourismRoute } from "@/lib/tourism-route";

/** Phone invitations to help with a trip that I have not answered. */
export async function GET() {
  return tourismRoute(async (userId) => ({ invitations: await listMyTourismInvitations(prisma, userId) }));
}
