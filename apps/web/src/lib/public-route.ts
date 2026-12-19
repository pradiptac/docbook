import { connection } from "next/server";
import { takeRateLimitAsync } from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";
import { clientIpFromHeaders } from "@/lib/client-ip";

export const noStore = { "cache-control": "private, no-store" };

/** Public route body: JSON result, business errors as their status. */
export async function publicRoute<T>(
  fn: () => Promise<T>,
  options: { status?: number; headers?: Record<string, string> } = {},
): Promise<Response> {
  await connection();
  try {
    const data = await fn();
    return Response.json(data ?? { ok: true }, { status: options.status ?? 200, headers: options.headers ?? noStore });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json({ code: "VALIDATION_ERROR", message: "Invalid JSON." }, { status: 400, headers: noStore });
    }
    return jsonError(error);
  }
}

/** Per-client-IP limit for a public form; a 429 Response when over it. */
export async function limitByIp(request: Request, bucket: string, limit: number, windowMs: number): Promise<Response | null> {
  const ip = clientIpFromHeaders((name) => request.headers.get(name));
  const r = await takeRateLimitAsync(`${bucket}:${ip}`, limit, windowMs);
  if (r.allowed) return null;
  return Response.json(
    { code: "RATE_LIMITED", message: "Too many requests. Please try again in a little while." },
    { status: 429, headers: { ...noStore, "retry-after": String(Math.max(1, Math.ceil(r.retryAfterMs / 1000))) } },
  );
}

/** Integer query param or undefined. */
export function intParam(v: string | null): number | undefined {
  if (!v) return undefined;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}
