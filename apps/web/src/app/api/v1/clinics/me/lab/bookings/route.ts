import { prisma } from "@docbook/database";
import { listLabBookingsForLab } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Lab staff: the lab's orders (`status` filter optional). */
export async function GET(request: Request) {
  const status = new URL(request.url).searchParams.get("status");
  return meRoute((userId) => listLabBookingsForLab(prisma, userId, { status }));
}
