import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { deleteScheduleException } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser(["DOCTOR", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await context.params;

  try {
    const result = await deleteScheduleException(prisma, authz.userId, id);
    return Response.json(result, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
