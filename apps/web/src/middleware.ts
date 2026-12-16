import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isOriginAllowed, parseCorsOrigins } from "@/lib/cors";

type Bucket = { count: number; resetAt: number };

/** Edge-safe in-process limiter (Redis-backed limits apply in Node for API keys). */
const buckets = new Map<string, Bucket>();

function takeMemoryLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; remaining: number; retryAfterMs: number; resetAt: number } {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    const resetAt = now + windowMs;
    buckets.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: limit - 1, retryAfterMs: 0, resetAt };
  }
  if (current.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs: Math.max(0, current.resetAt - now),
      resetAt: current.resetAt,
    };
  }
  current.count += 1;
  return {
    allowed: true,
    remaining: limit - current.count,
    retryAfterMs: 0,
    resetAt: current.resetAt,
  };
}

function envInt(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function clientIp(request: NextRequest): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local"
  );
}

function skipIpLimit(pathname: string): boolean {
  return (
    pathname === "/api/v1/health" ||
    pathname === "/api/v1/openapi" ||
    pathname.startsWith("/api/v1/payments/razorpay/webhook") ||
    pathname.startsWith("/api/v1/abdm/callbacks") ||
    pathname.startsWith("/api/v1/notifications/whatsapp/inbound") ||
    pathname.includes("/promo/")
  );
}

function catcherLimit(pathname: string): boolean {
  return pathname.startsWith("/api/v1/sandbox/webhook-catcher");
}

function applyCors(request: NextRequest, response: NextResponse): NextResponse {
  const origin = request.headers.get("origin");
  if (!origin || !isOriginAllowed(origin)) {
    return response;
  }
  response.headers.set("Access-Control-Allow-Origin", origin);
  response.headers.set("Access-Control-Allow-Credentials", "true");
  response.headers.set(
    "Access-Control-Allow-Methods",
    "GET,POST,PUT,PATCH,DELETE,OPTIONS",
  );
  response.headers.set(
    "Access-Control-Allow-Headers",
    "Authorization, Content-Type, X-Requested-With, X-Docbook-Signature",
  );
  response.headers.set("Access-Control-Max-Age", "86400");
  response.headers.set("Vary", "Origin");
  return response;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (request.method === "OPTIONS") {
    const origin = request.headers.get("origin");
    // Reflect only allowlisted origins; deny others without ACAO
    if (origin && isOriginAllowed(origin)) {
      const preflight = new NextResponse(null, { status: 204 });
      return applyCors(request, preflight);
    }
    // No partner CORS configured / unknown origin
    if (!parseCorsOrigins().length && !origin) {
      return new NextResponse(null, { status: 204 });
    }
    return new NextResponse(null, { status: 403 });
  }

  let response = NextResponse.next();

  if (!skipIpLimit(pathname)) {
    const isCatcher = catcherLimit(pathname);
    const limit = isCatcher
      ? envInt("SANDBOX_CATCHER_RATE_LIMIT", 30)
      : envInt("API_RATE_LIMIT", 120);
    const windowMs = isCatcher
      ? envInt("SANDBOX_CATCHER_RATE_WINDOW_MS", 60_000)
      : envInt("API_RATE_WINDOW_MS", 60_000);
    const bucketKey = isCatcher
      ? `catcher:${clientIp(request)}`
      : `ip:${clientIp(request)}`;
    const outcome = takeMemoryLimit(bucketKey, limit, windowMs);
    response.headers.set("X-RateLimit-Limit", String(limit));
    response.headers.set(
      "X-RateLimit-Remaining",
      String(Math.max(0, outcome.remaining)),
    );
    response.headers.set(
      "X-RateLimit-Reset",
      String(Math.ceil(outcome.resetAt / 1000)),
    );
    if (!outcome.allowed) {
      response = NextResponse.json(
        {
          code: "RATE_LIMITED",
          message: "Too many requests. Slow down and retry.",
        },
        {
          status: 429,
          headers: {
            "cache-control": "no-store",
            "Retry-After": String(
              Math.max(1, Math.ceil(outcome.retryAfterMs / 1000)),
            ),
            "X-RateLimit-Limit": String(limit),
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": String(Math.ceil(outcome.resetAt / 1000)),
          },
        },
      );
    }
  }

  return applyCors(request, response);
}

export const config = {
  matcher: ["/api/v1/:path*"],
};
