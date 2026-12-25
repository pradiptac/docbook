import { prisma } from "@docbook/database";
import { addWalkIn } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan K2: add someone who came without booking `{ name, phone?, age? }`; they are checked in for today. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute(
    async (userId) =>
      addWalkIn(prisma, userId, "clinic", id, await readJson(request)),
    {
      roles: ["CLINIC_OWNER", "SUPER_ADMIN"],
      status: 201,
    },
  );
}
