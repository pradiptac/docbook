import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getInvoiceForUser, toInvoiceDto } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  const { id } = await context.params;
  try {
    const row = await getInvoiceForUser(prisma, authed.userId, id);
    return Response.json(toInvoiceDto(row), {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
