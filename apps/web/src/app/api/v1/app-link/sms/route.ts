import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { sendAppLinkSms } from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";
import { clientIpFromHeaders } from "@/lib/client-ip";

/** "Send me the app": texts the Android download link to `{ phone }`. Rate limited per IP and per number. */
export async function POST(request: Request) {
  await connection();
  try {
    const raw = await request.json().catch(() => ({}));
    const ip = clientIpFromHeaders((name) => request.headers.get(name));
    const origin = process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(request.url).origin;
    const data = await sendAppLinkSms(prisma, { raw, ip, origin });
    return Response.json(data, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    const retry = (error as { retryAfterMs?: number }).retryAfterMs;
    const res = jsonError(error);
    if (retry) res.headers.set("retry-after", String(Math.ceil(retry / 1000)));
    return res;
  }
}
