import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listSupportTickets } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET(request: Request) {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const url = new URL(request.url);
  const status = url.searchParams.get("status") ?? undefined;
  try {
    const rows = await listSupportTickets(prisma, { status });
    return Response.json({ results: rows }, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
