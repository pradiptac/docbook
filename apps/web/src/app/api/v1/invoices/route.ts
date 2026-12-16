import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listInvoicesForUser } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  try {
    const results = await listInvoicesForUser(prisma, authed.userId);
    return Response.json(
      { results },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
