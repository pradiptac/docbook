import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { createSettlements, istDaysPeriod, listSettlements, type SettlementStatusValue } from "@docbook/business-logic";
import { settlementPeriodSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

const NO_STORE = { "cache-control": "private, no-store" };
const STATUSES = new Set(["DRAFT", "APPROVED", "PAID", "ON_HOLD"]);

/** Provider payouts, newest first (?status=DRAFT|APPROVED|PAID|ON_HOLD). */
export async function GET(request: Request) {
  await connection();
  const authed = await requireSessionUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  try {
    const raw = new URL(request.url).searchParams.get("status");
    const status = raw && STATUSES.has(raw) ? (raw as SettlementStatusValue) : null;
    const results = await listSettlements(prisma, { status });
    return Response.json({ results }, { headers: NO_STORE });
  } catch (e) {
    return jsonError(e);
  }
}

/** Create draft payouts for every payee with unsettled payments in the period. */
export async function POST(request: Request) {
  await connection();
  const authed = await requireSessionUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const parsed = settlementPeriodSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ code: "VALIDATION_ERROR", message: "Choose a start and end date.", details: parsed.error.flatten() }, { status: 400 });
  }
  try {
    const period = istDaysPeriod(parsed.data.from, parsed.data.to);
    const out = await createSettlements(prisma, { ...period, actorUserId: authed.userId });
    return Response.json(out, { status: 201, headers: NO_STORE });
  } catch (e) {
    return jsonError(e);
  }
}
