import { connection } from "next/server";
import { headers } from "next/headers";
import { z } from "zod";
import { prisma } from "@docbook/database";
import { reportError, takeRateLimitAsync } from "@docbook/business-logic";
import { clientIpFromHeaders } from "@/lib/client-ip";

const Body = z.object({
  name: z.string().max(80),
  message: z.string().min(1).max(500),
  stack: z.string().max(4000).default(""),
  path: z.string().max(300),
});

/** Website only: a fault in the browser, counted in Admin → Errors. Cleaned of personal details before it is saved; 6 per 10 minutes per address. */
export async function POST(request: Request) {
  await connection();
  const h = await headers();
  const limit = await takeRateLimitAsync(`client-error:${clientIpFromHeaders((n) => h.get(n))}`, 6, 10 * 60_000);
  if (!limit.allowed) return new Response(null, { status: 429 });
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ code: "VALIDATION_ERROR", message: "Not an error report." }, { status: 400 });
  reportError(prisma, { source: "browser", place: body.data.path, error: body.data });
  return new Response(null, { status: 204 });
}
