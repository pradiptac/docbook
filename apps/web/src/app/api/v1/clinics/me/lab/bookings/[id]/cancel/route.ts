import { prisma } from "@docbook/database";
import { cancelLabBookingByLab } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Lab staff: cancel an order `{ reason? }` with a full refund. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return meRoute(async (userId) => cancelLabBookingByLab(prisma, userId, id, await readJson(request)));
}
