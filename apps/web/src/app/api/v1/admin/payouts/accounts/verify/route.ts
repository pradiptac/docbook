import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { markPayoutAccountVerified } from "@docbook/business-logic";
import { payoutAccountVerifySchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

/** Mark a doctor's or clinic's payout account as checked. */
export async function POST(request: Request) {
  await connection();
  const authed = await requireSessionUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const parsed = payoutAccountVerifySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ code: "VALIDATION_ERROR", message: "Choose a payee." }, { status: 400 });
  try {
    const account = await markPayoutAccountVerified(prisma, { kind: parsed.data.payeeKind, id: parsed.data.payeeId });
    return Response.json({ account }, { headers: { "cache-control": "private, no-store" } });
  } catch (e) {
    return jsonError(e);
  }
}
