import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { revokeDoctorAssistantInvitation } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

/** Cancel an assistant invitation that has not been accepted yet. */
export async function POST(_request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser(["DOCTOR"]);
  if (authz instanceof Response) return authz;
  const { id } = await context.params;
  try {
    const result = await revokeDoctorAssistantInvitation(prisma, authz.userId, id);
    return Response.json(result, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
