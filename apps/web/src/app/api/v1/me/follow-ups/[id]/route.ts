import { prisma } from "@docbook/database";
import { dismissFollowUp } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Patient (or the doctor) dismisses a follow-up. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return meRoute((userId) => dismissFollowUp(prisma, userId, id));
}
