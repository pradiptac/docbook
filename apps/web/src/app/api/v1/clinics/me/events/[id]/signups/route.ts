import { prisma } from "@docbook/database";
import { healthEventSignups } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan K1: who has booked: places in booking order, then the waitlist, then cancellations. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute((userId) => healthEventSignups(prisma, userId, "clinic", id), {
    roles: ["CLINIC_OWNER", "SUPER_ADMIN"],
  });
}
