import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { recordSandboxCatcherEvent } from "@docbook/business-logic";

/**
 * Public sandbox webhook catcher (D-051).
 * Partners point test endpoints here; payloads are listed in /admin/sandbox.
 */
export async function POST(request: Request) {
  await connection();
  return capture(request);
}

export async function PUT(request: Request) {
  await connection();
  return capture(request);
}

async function capture(request: Request) {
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
      key.toLowerCase() === "cookie"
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
