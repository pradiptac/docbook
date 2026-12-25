import { prisma } from "@docbook/database";
import { checkProcedureStep } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan J1: tick off a preparation step, or untick it: `{ stepId, done }`. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute(
    async (userId) =>
      checkProcedureStep(prisma, userId, id, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
