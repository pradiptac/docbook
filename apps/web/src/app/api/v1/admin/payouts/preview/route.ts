import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { istDaysPeriod, previewSettlements } from "@docbook/business-logic";
import { settlementPeriodSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

/** What a payout run would contain for ?from=YYYY-MM-DD&to=YYYY-MM-DD (IST, inclusive). */
export async function GET(request: Request) {
  await connection();
  const authed = await requireSessionUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const q = new URL(request.url).searchParams;
  const parsed = settlementPeriodSchema.safeParse({ from: q.get("from"), to: q.get("to") });
  if (!parsed.success) {
    return Response.json({ code: "VALIDATION_ERROR", message: "Choose a start and end date." }, { status: 400 });
  }
  try {
    const out = await previewSettlements(prisma, istDaysPeriod(parsed.data.from, parsed.data.to));
    return Response.json(out, { headers: { "cache-control": "private, no-store" } });
  } catch (e) {
    return jsonError(e);
  }
}
