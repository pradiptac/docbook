import { prisma } from "@docbook/database";
import { sendEventThankYou } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan K3: send a thank-you `{ note, leaflets: ["builtin:<key>" | "custom:<id>"] }` to everyone who came. Once per event. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute(
    async (userId) =>
      sendEventThankYou(prisma, userId, "clinic", id, await readJson(request)),
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}
