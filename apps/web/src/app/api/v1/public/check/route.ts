import { connection } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@docbook/database";
import { runSymptomCheck, takeRateLimitAsync } from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";
import { clientIpFromHeaders } from "@/lib/client-ip";

/**
 * Public "Check what you need" answers → urgent-care advice, or a speciality
 * with a few soonest doctors. Not a diagnosis. Rate-limited per IP.
 */
export async function POST(request: Request) {
  await connection();
  const h = await headers();
  const ip = clientIpFromHeaders((n) => h.get(n));
  const limit = await takeRateLimitAsync(`check:${ip}`, 30, 10 * 60_000);
  if (!limit.allowed) {
    return Response.json(
      { code: "RATE_LIMITED", message: "Too many checks. Please wait a few minutes." },
      { status: 429, headers: { "retry-after": String(Math.ceil(limit.retryAfterMs / 1000)) } },
    );
  }
  try {
    const body = await request.json().catch(() => null);
    const data = await runSymptomCheck(prisma, body);
    return Response.json(data, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
