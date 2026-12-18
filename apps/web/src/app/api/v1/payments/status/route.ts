import { connection } from "next/server";
import { getPaymentsAvailability } from "@docbook/business-logic";

export async function GET() {
  await connection();
  const status = getPaymentsAvailability();
  // Always 200: clients treat `available: false` as soft degradation
  // (pay at clinic). A 503 was surfacing as a console/network error on booking.
  return Response.json(status, {
    status: 200,
    headers: { "cache-control": "no-store" },
  });
}
