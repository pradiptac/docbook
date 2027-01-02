import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isOriginAllowed, parseCorsOrigins } from "@/lib/cors";
import { takeRateLimitAsync } from "@docbook/business-logic/rate-limit";
import { clientIpFromHeaders } from "@/lib/client-ip";
import { prisma } from "@docbook/database";
import { resolveSlugRedirect, slugFormatProblem } from "@docbook/business-logic/public-slug";
import { embedFrameAncestors, getEmbedDomains } from "@docbook/business-logic/embed-domains";
import { cachedPublicRouteExists, publicRouteFor } from "@docbook/business-logic/route-exists";
import { isPublicLowercasePath } from "@/lib/lowercase-path";

const PROFILE_PATH = /^\/(doctor|clinic|book)\/([^/]+)\/?$/;

/**
 * Old public addresses (a doctor or clinic changed theirs) answer with a
 * real 308 here: pages stream a shell first, so a redirect thrown while
 * rendering reaches crawlers as a 200 with a meta refresh.
 */
async function profileRedirect(request: NextRequest): Promise<NextResponse | null> {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const match = PROFILE_PATH.exec(request.nextUrl.pathname);
  if (!match) return null;
  const kind = match[1] === "clinic" ? "clinic" : "doctor";
  let slug: string;
  try {
    slug = decodeURIComponent(match[2]!).toLowerCase();
  } catch {
    return null;
  }
  // Portal routes and malformed values are never old addresses: skip the lookup.
  if (slugFormatProblem(slug, kind)) return null;
  const current = await resolveSlugRedirect(prisma, kind, slug).catch(() => null);
  if (!current) return null;
  const url = request.nextUrl.clone();
  url.pathname = `/${match[1]}/${current}`;
  return NextResponse.redirect(url, 308);
}

/**
 * Public addresses are lowercase. `/doctor/Dr-Sharma` or `/india/West-Bengal/Kolkata`
 * answer with a 308 to the lowercase form, so one page never has two URLs.
 */
function lowercaseRedirect(request: NextRequest): NextResponse | null {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const { pathname } = request.nextUrl;
  if (!/[A-Z]/.test(pathname) || !isPublicLowercasePath(pathname)) return null;
  const url = request.nextUrl.clone();
  url.pathname = pathname.toLowerCase();
  return NextResponse.redirect(url, 308);
}

/** Path with no route: Next answers it with the not-found page and a real 404. */
const NOT_FOUND_PATH = "/_docbook/not-found";

/**
 * Unknown slugs on public pages get a real 404 (audit M2). Pages stream a
 * 200 shell before they can call notFound(), so the lookup happens here, on
 * a short cache. Lookup errors let the page render (fail open).
 */
async function missingPublicRoute(request: NextRequest): Promise<NextResponse | null> {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const route = publicRouteFor(request.nextUrl.pathname, request.nextUrl.searchParams);
  if (!route) return null;
  const exists = await cachedPublicRouteExists(prisma, route).catch(() => null);
  if (exists !== false) return null;
  const url = request.nextUrl.clone();
  url.pathname = NOT_FOUND_PATH;
  url.search = "";
  return NextResponse.rewrite(url);
}

function envInt(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function clientIp(request: NextRequest): string {
  return clientIpFromHeaders((name) => request.headers.get(name));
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

const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Cookie-authenticated writes must come from this site or an allowlisted
 * partner origin. Requests without an Origin (server-to-server, native apps)
 * and bearer/API-key calls are unaffected; signed webhooks are skipped.
 */
function isCrossSiteWrite(request: NextRequest): boolean {
  if (!UNSAFE_METHODS.has(request.method)) return false;
  const origin = request.headers.get("origin");
  if (!origin || origin === "null") return false;
  if (request.headers.get("authorization")) return false;
  if (!request.headers.get("cookie")) return false;
  if (skipIpLimit(request.nextUrl.pathname)) return false;
  if (isOriginAllowed(origin)) return false;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return true;
  }
  const host =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host") ||
    request.nextUrl.host;
  return originHost !== host;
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

const EMBED_PATH = /^\/embed\/book\/([^/]+)\/?$/;

/**
 * Booking widget: only this site and the owner's listed sites may frame it.
 * The global headers in next.config skip /embed/, so this is its only CSP.
 */
async function embedResponse(request: NextRequest): Promise<NextResponse> {
  const match = EMBED_PATH.exec(request.nextUrl.pathname);
  if (!match) {
    const other = NextResponse.next();
    other.headers.set("Content-Security-Policy", "frame-ancestors 'self'; base-uri 'self'; object-src 'none'");
    other.headers.set("X-Frame-Options", "SAMEORIGIN");
    return other;
  }
  let slug = "";
  try {
    slug = decodeURIComponent(match[1]!).toLowerCase().slice(0, 160);
  } catch {
    slug = "";
  }
  const kind = request.nextUrl.searchParams.get("kind") === "clinic" ? "clinic" : "doctor";
  const missing = await missingPublicRoute(request);
  if (missing) {
    missing.headers.set("Content-Security-Policy", "frame-ancestors 'self'; base-uri 'self'; object-src 'none'");
    missing.headers.set("X-Frame-Options", "SAMEORIGIN");
    return missing;
  }
  const domains = slug ? await getEmbedDomains(prisma, kind, slug).catch(() => [] as string[]) : [];
  const response = NextResponse.next();
  response.headers.set("Content-Security-Policy", `${embedFrameAncestors(domains)}; base-uri 'self'; object-src 'none'`);
  if (!domains.length) response.headers.set("X-Frame-Options", "SAMEORIGIN");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/embed/")) {
    return embedResponse(request);
  }

  if (!pathname.startsWith("/api/")) {
    return lowercaseRedirect(request) ?? (await profileRedirect(request)) ?? (await missingPublicRoute(request)) ?? NextResponse.next();
  }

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

  if (isCrossSiteWrite(request)) {
    return NextResponse.json(
      { code: "FORBIDDEN_ORIGIN", message: "Cross-site request blocked." },
      { status: 403, headers: { "cache-control": "no-store" } },
    );
  }

  // Route identity for Bearer scope checks (lib/api-auth). Always overwrite
  // so a client cannot pick the route its key is checked against.
  const forwarded = new Headers(request.headers);
  forwarded.set("x-docbook-route", `${request.method} ${pathname}`);
  let response = NextResponse.next({ request: { headers: forwarded } });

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
    // Shared across processes via Redis when REDIS_URL is set (M4).
    const taken = await takeRateLimitAsync(bucketKey, limit, windowMs);
    const outcome = {
      ...taken,
      resetAt: Date.now() + (taken.allowed ? windowMs : taken.retryAfterMs),
    };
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
  matcher: [
    "/api/v1/:path*",
    "/doctor/:slug",
    "/clinic/:slug",
    "/book/:slug",
    "/pages/:slug",
    "/questions/:slug",
    "/events/:slug",
    "/events/in/:city",
    "/health/:slug",
    "/lab-tests",
    "/lab-tests/:slug",
    "/test-guide",
    "/test-guide/:slug",
    "/health-checkups",
    "/for-travel-partners",
    "/patient/medical-tourism/:path*",
    "/coordinator/tourism/:path*",
    "/partner/tourism/:path*",
    "/admin/travel-partners",
    "/specialities/:slug",
    "/doctors/:city/:speciality",
    "/india/:state/:city",
    "/lobby/:clinic/:branch",
    "/embed/:path*",
    // Any page path with a capital letter, for the lowercase 308 (not assets or the API).
    "/((?!_next/|api/)[^.]*[A-Z][^.]*)",
  ],
};
