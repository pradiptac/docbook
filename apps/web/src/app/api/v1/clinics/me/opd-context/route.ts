import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getClinicOpdContext } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET(request: Request) {
  await connection();
  const authed = await requireAuthedUser([
    "CLINIC_OWNER",
    "CLINIC_STAFF",
    "SUPER_ADMIN",
  ]);
  if (authed instanceof Response) return authed;

  const url = new URL(request.url);
  const branchId = url.searchParams.get("branchId") ?? undefined;

  try {
    const data = await getClinicOpdContext(prisma, authed.userId, { branchId });
    return Response.json(data, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
