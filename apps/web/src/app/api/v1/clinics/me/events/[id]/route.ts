import { prisma } from "@docbook/database";
import { updateHealthEvent } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan K1: edit an event (same body as create). Seats cannot drop below places taken; people booked are told when the time or place changes. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute(
    async (userId) =>
      updateHealthEvent(prisma, userId, "clinic", id, await readJson(request)),
    {
      roles: ["CLINIC_OWNER", "SUPER_ADMIN"],
    },
  );
}
