import { prisma } from "@docbook/database";
import { setProcedureStatus } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan J1: mark a procedure `{ status: "done" | "cancelled" }`. The patient is told about a cancellation. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute(
    async (userId) =>
      setProcedureStatus(prisma, userId, id, await readJson(request)),
    { roles: ["DOCTOR"] },
  );
}
