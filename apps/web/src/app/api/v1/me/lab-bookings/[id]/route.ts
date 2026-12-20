import { prisma } from "@docbook/database";
import { getMyLabBooking } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** One of the patient's lab orders with its status history and refund options. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return meRoute((userId) => getMyLabBooking(prisma, userId, id));
}
