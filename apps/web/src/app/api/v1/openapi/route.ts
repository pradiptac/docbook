import { connection } from "next/server";
import { buildOpenApiDocument } from "@docbook/validation";

/**
 * Public origin for the spec's `servers` entry. Behind nginx, `request.url`
 * carries the bind address (e.g. https://0.0.0.0:3000), so prefer the
 * configured app URL, then forwarded host headers.
 */
function publicOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "");
  if (configured) return configured;

  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host")?.trim();
  if (host) {
    const proto =
      request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
      new URL(request.url).protocol.replace(":", "");
    return `${proto}://${host}`;
  }
  return new URL(request.url).origin;
}

export async function GET(request: Request) {
  await connection();
  const document = buildOpenApiDocument({ serverUrl: publicOrigin(request) });
  return Response.json(document, {
    headers: {
      "cache-control": "public, max-age=60",
      "content-type": "application/json; charset=utf-8",
    },
  });
}
