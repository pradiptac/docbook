import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listPrivacyRequests } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authz = await requireSessionUser();
  if (authz instanceof Response) return authz;

  try {
    const requests = await listPrivacyRequests(prisma, authz.userId);
    return Response.json(
      { requests },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
