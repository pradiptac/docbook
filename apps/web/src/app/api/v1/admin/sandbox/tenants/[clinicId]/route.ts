import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { wipeSandboxTenant } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

type Params = { params: Promise<{ clinicId: string }> };

export async function DELETE(_request: Request, { params }: Params) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { clinicId } = await params;

  try {
    const result = await wipeSandboxTenant(prisma, authz.userId, clinicId);
    return Response.json(result, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
