import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  ensureInvoicePdf,
  getInvoiceForUser,
} from "@docbook/business-logic";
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
    const invoice = await getInvoiceForUser(prisma, authed.userId, id);
    const { body } = await ensureInvoicePdf(prisma, invoice);
    return new Response(new Uint8Array(body), {
      status: 200,
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `inline; filename="${invoice.invoiceNumber}.pdf"`,
        "cache-control": "private, no-store",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
