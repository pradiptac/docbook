import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { adminAlerts, adminCreateAlert } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

const noStore = { "cache-control": "private, no-store" };

/** Plan I3: seasonal and local health alerts, with how many were sent and closed. */
export async function GET() {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  try {
    return Response.json(
      { alerts: await adminAlerts(prisma) },
      { headers: noStore },
    );
  } catch (error) {
    return jsonError(error);
  }
}

/** Add an alert: `{ title, body, titleHi?, bodyHi?, level: info|watch, topic, cities[], months[], startsOn?, endsOn? }`. A watch alert is also sent once, by the daily notices, to patients who visited in those cities. */
export async function POST(request: Request) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  try {
    const body = ((await request.json().catch(() => null)) ?? {}) as Record<
      string,
      unknown
    >;
    return Response.json(await adminCreateAlert(prisma, authz.userId, body), {
      status: 201,
      headers: noStore,
    });
  } catch (error) {
    return jsonError(error);
  }
}
