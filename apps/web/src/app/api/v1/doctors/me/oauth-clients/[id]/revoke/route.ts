import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { revokeDoctorOauthClient } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

type Params = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Params) {
  await connection();
  const authz = await requireSessionUser(["DOCTOR", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await params;

  try {
    const client = await revokeDoctorOauthClient(prisma, authz.userId, id);
    return Response.json(
      { client },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
