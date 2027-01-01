import { takeRateLimitAsync } from "@docbook/business-logic";
import { clientIpFromHeaders } from "@/lib/client-ip";

/** Ten tries a minute from one address, for the public code and password steps. */
export async function authLimit(request: Request, name: string): Promise<Response | null> {
  const limit = await takeRateLimitAsync(`${name}:${clientIpFromHeaders((name) => request.headers.get(name))}`, 10, 60_000);
  if (limit.allowed) return null;
  return Response.json(
    { code: "RATE_LIMITED", message: "Too many tries. Wait a minute and try again." },
    { status: 429, headers: { "retry-after": String(Math.ceil(limit.retryAfterMs / 1000)), "cache-control": "no-store" } },
  );
}
