import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listAdminAppointments } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET(request: Request) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const q = new URL(request.url).searchParams.get("q") ?? undefined;
    const appointments = await listAdminAppointments(prisma, { q });
    return Response.json({ appointments }, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
