import { prisma } from "@docbook/database";
import { acknowledgeProcedure } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan J1: "I have read and understood" the procedure's information sheet. */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute((userId) => acknowledgeProcedure(prisma, userId, id), {
    roles: ["PATIENT"],
  });
}
