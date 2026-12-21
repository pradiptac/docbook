import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { discardSettlement, setSettlementStatus } from "@docbook/business-logic";
import { settlementStatusSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

/** Approve, mark paid (with reference), hold (with note) or move back to draft. */
export async function PATCH(request: Request, { params }: Ctx) {
  await connection();
  const authed = await requireSessionUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const { id } = await params;
  const parsed = settlementStatusSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ code: "VALIDATION_ERROR", message: "Choose a status.", details: parsed.error.flatten() }, { status: 400 });
  }
  try {
    const row = await setSettlementStatus(prisma, { id, ...parsed.data, actorUserId: authed.userId });
    return Response.json({ id: row.id, status: row.status }, { headers: { "cache-control": "private, no-store" } });
  } catch (e) {
    return jsonError(e);
  }
}

/** Remove a draft or held payout; its payments go back into the next run. */
export async function DELETE(_request: Request, { params }: Ctx) {
  await connection();
  const authed = await requireSessionUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const { id } = await params;
  try {
    return Response.json(await discardSettlement(prisma, id), { headers: { "cache-control": "private, no-store" } });
  } catch (e) {
    return jsonError(e);
  }
}
