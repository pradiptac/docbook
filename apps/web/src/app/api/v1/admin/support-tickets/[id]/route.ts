import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { updateSupportTicket } from "@docbook/business-logic";
import { updateSupportTicketSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = updateSupportTicketSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid ticket update.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }
  try {
    const row = await updateSupportTicket(
      prisma,
      authed.userId,
      id,
      parsed.data,
    );
    return Response.json(row, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
