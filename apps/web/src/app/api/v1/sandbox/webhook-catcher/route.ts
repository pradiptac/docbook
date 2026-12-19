import { createHash, timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { recordSandboxCatcherEvent } from "@docbook/business-logic";

/**
 * Public sandbox webhook catcher (D-051).
 * Partners point test endpoints here; payloads are listed in /admin/sandbox.
 * Production may require DOCBOOK_SANDBOX_CATCHER_SECRET via
 * x-docbook-sandbox-secret (or ?secret=). IP rate-limited in proxy.ts.
 */
export async function POST(request: Request) {
  await connection();
  return capture(request);
}

export async function PUT(request: Request) {
  await connection();
  return capture(request);
}

function isProduction() {
  return process.env.NODE_ENV === "production";
}

function authorizeCatcher(request: Request): Response | null {
  const required = process.env.DOCBOOK_SANDBOX_CATCHER_SECRET?.trim();
  if (!required) {
    if (isProduction()) {
      return Response.json(
        {
          code: "CATCHER_DISABLED",
          message:
            "Sandbox webhook catcher requires DOCBOOK_SANDBOX_CATCHER_SECRET in production.",
        },
        { status: 403, headers: { "cache-control": "no-store" } },
      );
    }
    return null;
  }
  const url = new URL(request.url);
  const provided =
    request.headers.get("x-docbook-sandbox-secret")?.trim() ||
    url.searchParams.get("secret")?.trim() ||
    "";
  const digest = (v: string) => createHash("sha256").update(v).digest();
  if (!timingSafeEqual(digest(provided), digest(required))) {
    return Response.json(
      {
        code: "CATCHER_UNAUTHORIZED",
        message: "Invalid or missing sandbox catcher secret.",
      },
      { status: 401, headers: { "cache-control": "no-store" } },
    );
  }
  return null;
}

async function capture(request: Request) {
  const denied = authorizeCatcher(request);
  if (denied) return denied;

  const url = new URL(request.url);
  const tenantKey =
    url.searchParams.get("tenant") ||
    request.headers.get("x-docbook-sandbox-tenant");
  const rawBody = await request.text();
  let body: unknown = null;
  if (rawBody) {
    try {
      body = JSON.parse(rawBody);
    } catch {
      body = { raw: rawBody };
    }
  }

  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    if (
      key.toLowerCase() === "authorization" ||
      key.toLowerCase() === "cookie" ||
      key.toLowerCase() === "x-docbook-sandbox-secret"
    ) {
      headers[key] = "[redacted]";
      return;
    }
    headers[key] = value;
  });

  const result = await recordSandboxCatcherEvent(prisma, {
    tenantKey,
    method: request.method,
    headers,
    body,
    rawBody,
  });

  return Response.json(
    { ok: true, ...result },
    { status: 202, headers: { "cache-control": "no-store" } },
  );
}
