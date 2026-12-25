import { prisma } from "@docbook/database";
import { checkInAttendee } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan K2: check someone in for today's session: `{ code }` (typed or scanned) or `{ signupId }`. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute(
    async (userId) =>
      checkInAttendee(prisma, userId, "clinic", id, await readJson(request)),
    {
      roles: ["CLINIC_OWNER", "SUPER_ADMIN"],
    },
  );
}
