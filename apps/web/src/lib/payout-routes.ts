import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  clinicOwnerPayee,
  doctorPayee,
  getPayoutAccount,
  payoutScheduleNote,
  providerSettlements,
  settlementsStatementCsv,
  upsertPayoutAccount,
  type PayeeRef,
} from "@docbook/business-logic";
import { payoutAccountSchema } from "@docbook/validation";
import type { UserRole } from "@docbook/shared-types";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

/**
 * Shared handlers for a provider's own payouts. The payee always comes from
 * the signed-in user (their doctor profile, or the clinic they own), never
 * from the request.
 */
type Kind = "doctor" | "clinic";

const ROLES: Record<Kind, UserRole[]> = {
  doctor: ["DOCTOR", "SUPER_ADMIN"],
  clinic: ["CLINIC_OWNER", "SUPER_ADMIN"],
};

const NO_STORE = { "cache-control": "private, no-store" };

async function payee(kind: Kind): Promise<PayeeRef | Response> {
  const authed = await requireSessionUser(ROLES[kind]);
  if (authed instanceof Response) return authed;
  try {
    return kind === "doctor" ? await doctorPayee(prisma, authed.userId) : await clinicOwnerPayee(prisma, authed.userId);
  } catch (e) {
    return jsonError(e);
  }
}

export async function listOwnPayouts(kind: Kind) {
  await connection();
  const p = await payee(kind);
  if (p instanceof Response) return p;
  try {
    const [results, account, scheduleNote] = await Promise.all([
      providerSettlements(prisma, p),
      getPayoutAccount(prisma, p),
      payoutScheduleNote(prisma),
    ]);
    return Response.json({ results, account, scheduleNote }, { headers: NO_STORE });
  } catch (e) {
    return jsonError(e);
  }
}

export async function ownPayoutStatement(kind: Kind) {
  await connection();
  const p = await payee(kind);
  if (p instanceof Response) return p;
  try {
    const rows = await providerSettlements(prisma, p, 500);
    return new Response(settlementsStatementCsv(rows), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="payout-statement-${new Date().toISOString().slice(0, 10)}.csv"`,
        ...NO_STORE,
      },
    });
  } catch (e) {
    return jsonError(e);
  }
}

export async function getOwnPayoutAccount(kind: Kind) {
  await connection();
  const p = await payee(kind);
  if (p instanceof Response) return p;
  try {
    return Response.json({ account: await getPayoutAccount(prisma, p) }, { headers: NO_STORE });
  } catch (e) {
    return jsonError(e);
  }
}

export async function putOwnPayoutAccount(kind: Kind, request: Request) {
  await connection();
  const p = await payee(kind);
  if (p instanceof Response) return p;
  const parsed = payoutAccountSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ code: "VALIDATION_ERROR", message: "Check the payout account details.", details: parsed.error.flatten() }, { status: 400 });
  }
  try {
    return Response.json({ account: await upsertPayoutAccount(prisma, p, parsed.data) }, { headers: NO_STORE });
  } catch (e) {
    return jsonError(e);
  }
}
