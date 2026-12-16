import { headers } from "next/headers";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { createSupportTicket } from "@docbook/business-logic";
import { createSupportTicketSchema } from "@docbook/validation";
import { auth } from "@/lib/auth";
import { jsonError } from "@/lib/api-auth";

export async function POST(request: Request) {
  await connection();
  const body = await request.json().catch(() => null);
  const parsed = createSupportTicketSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid support ticket.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  let userId: string | null = null;
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    userId = session?.user?.id ?? null;
  } catch {
    userId = null;
  }

  try {
    const row = await createSupportTicket(prisma, parsed.data, userId);
    return Response.json(
      { id: row.id, status: row.status },
      { status: 201, headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
