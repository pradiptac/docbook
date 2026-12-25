import { prisma } from "@docbook/database";
import { eventResults } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan K3: how the event went: attendance, readings, feedback, the call-back list and the thank-you. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute((userId) => eventResults(prisma, userId, "clinic", id), {
    roles: ["CLINIC_OWNER", "SUPER_ADMIN"],
  });
}
