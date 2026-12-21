import { takeRateLimitAsync, verifyVisitActionToken } from "@docbook/business-logic";
import { clientIpFromHeaders } from "@/lib/client-ip";

const NO_STORE = { "cache-control": "private, no-store" };

/**
 * Shared checks for the no-login visit links: a per-IP limit, then the signed
 * token (it is the only credential). Returns the appointment id or a Response.
 */
export async function visitFromRequest(request: Request, body: unknown): Promise<string | Response> {
  const ip = clientIpFromHeaders((name) => request.headers.get(name));
  const limit = await takeRateLimitAsync(`visit-action:${ip}`, 20, 10 * 60_000);
  if (!limit.allowed) {
    return Response.json(
      { code: "RATE_LIMITED", message: "Too many tries. Please wait a few minutes." },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(Math.ceil(limit.retryAfterMs / 1000)) } },
    );
  }
  const token = typeof (body as { token?: unknown })?.token === "string" ? (body as { token: string }).token : "";
  const v = verifyVisitActionToken(token);
  if (!v) {
    return Response.json(
      { code: "INVALID_LINK", message: "This link has expired or is not valid." },
      { status: 404, headers: NO_STORE },
    );
  }
  return v.appointmentId;
}

export { NO_STORE };
