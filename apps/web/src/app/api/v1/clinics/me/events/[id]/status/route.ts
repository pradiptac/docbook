import { prisma } from "@docbook/database";
import { setHealthEventStatus } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan K1: `{ action: "publish" }` shows a draft to patients; `{ action: "cancel", note? }` cancels it and tells everyone booked. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute(
    async (userId) =>
      setHealthEventStatus(
        prisma,
        userId,
        "clinic",
        id,
        await readJson(request),
      ),
    {
      roles: ["CLINIC_OWNER", "SUPER_ADMIN"],
    },
  );
}
