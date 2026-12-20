import { prisma } from "@docbook/database";
import { cancelMyLabBooking } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Cancel a lab order before the sample is taken; the refund follows the visit refund policy. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return meRoute((userId) => cancelMyLabBooking(prisma, userId, id));
}
