import { connection } from "next/server";
import { getPaymentsAvailability } from "@docbook/business-logic";

export async function GET() {
  await connection();
  const status = getPaymentsAvailability();
  return Response.json(status, {
    status: status.available ? 200 : 503,
    headers: { "cache-control": "no-store" },
  });
}
