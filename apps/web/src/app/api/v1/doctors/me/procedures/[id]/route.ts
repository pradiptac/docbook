import { prisma } from "@docbook/database";
import { updateProcedurePlan } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan J1: edit a planned procedure (same body as creating it). Changing the information sheet asks the patient to confirm it again. */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute(
    async (userId) =>
      updateProcedurePlan(prisma, userId, id, await readJson(request)),
    { roles: ["DOCTOR"] },
  );
}
