import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getClinicAnalytics } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authed = await requireAuthedUser([
    "CLINIC_OWNER",
    "CLINIC_STAFF",
    "SUPER_ADMIN",
  ]);
  if (authed instanceof Response) return authed;
  try {
    const data = await getClinicAnalytics(prisma, authed.userId);
    return Response.json(data, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
