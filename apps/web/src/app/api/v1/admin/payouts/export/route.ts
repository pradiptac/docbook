import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listSettlements, settlementsBankCsv, type SettlementStatusValue } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

const STATUSES = new Set(["DRAFT", "APPROVED", "PAID", "ON_HOLD"]);

/** Bank upload CSV (account number last 4 only). Defaults to approved payouts. */
export async function GET(request: Request) {
  await connection();
  const authed = await requireSessionUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  try {
    const raw = new URL(request.url).searchParams.get("status") ?? "APPROVED";
    const status = STATUSES.has(raw) ? (raw as SettlementStatusValue) : "APPROVED";
    const rows = await listSettlements(prisma, { status, take: 1000 });
    return new Response(settlementsBankCsv(rows), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="payouts-${status.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv"`,
        "cache-control": "private, no-store",
      },
    });
  } catch (e) {
    return jsonError(e);
  }
}
