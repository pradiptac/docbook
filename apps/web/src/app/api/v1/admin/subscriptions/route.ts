import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listAdminSubscriptions } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const subscriptions = await listAdminSubscriptions(prisma);
    return Response.json({ subscriptions }, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
