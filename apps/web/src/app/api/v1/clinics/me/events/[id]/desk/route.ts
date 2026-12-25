import { prisma } from "@docbook/database";
import { campDesk } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan K2: the camp desk: everyone booked, who has come today, and their readings. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute((userId) => campDesk(prisma, userId, "clinic", id), {
    roles: ["CLINIC_OWNER", "SUPER_ADMIN"],
  });
}
