import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { revokeClinicInvitation } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

type Params = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Params) {
  await connection();
  const authz = await requireSessionUser(["CLINIC_OWNER", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await params;

  try {
    const invitation = await revokeClinicInvitation(prisma, authz.userId, id);
    return Response.json(
      { invitation },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
