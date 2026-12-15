import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getDoctorAnalytics } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authed = await requireAuthedUser(["DOCTOR", "SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  try {
    const data = await getDoctorAnalytics(prisma, authed.userId);
    return Response.json(data, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
