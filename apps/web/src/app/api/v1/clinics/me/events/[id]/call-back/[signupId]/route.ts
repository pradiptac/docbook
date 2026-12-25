import { prisma } from "@docbook/database";
import { setCallBack } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan K3: mark how a call-back went `{ status: "to_call" | "called" | "no_answer" | "booked" | "not_needed", note? }`. */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string; signupId: string }> },
) {
  const { id, signupId } = await params;
  return meRoute(
    async (userId) =>
      setCallBack(
        prisma,
        userId,
        "clinic",
        id,
        signupId,
        await readJson(request),
      ),
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}
