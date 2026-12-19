import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { searchDoctorsForClinic } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  try {
    const q = new URL(request.url).searchParams.get("q");
    const rows = await searchDoctorsForClinic(prisma, authed.userId, q);
    return Response.json(rows, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
