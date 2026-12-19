import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { auth } from "@/lib/auth";
import { isHandoffPath } from "@/lib/session-cookie";
import { createWebHandoff, WEB_HANDOFF_TTL_MS } from "@/lib/web-handoff";

/**
 * Signed-in app → one-time link that opens `next` in the in-app browser with
 * an HttpOnly session cookie set by the server (so no script ever handles it).
 * Body `{ next: "/patient/invoices" }`; returns `{ url, expiresInMs }`.
 */
export async function POST(request: Request) {
  await connection();
  const body = (await request.json().catch(() => null)) as { next?: unknown } | null;
  const next = body?.next;
  if (!isHandoffPath(next)) {
    return Response.json({ code: "VALIDATION_ERROR", message: "This page can't be opened in the app." }, { status: 400 });
  }
  const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
  if (!session?.session?.token) {
    return Response.json({ code: "UNAUTHENTICATED", message: "Please sign in again." }, { status: 401 });
  }
  const code = await createWebHandoff(prisma, session.session.token);
  const qs = new URLSearchParams({ code, next });
  return Response.json(
    { url: `/api/v1/auth/web-handoff/redeem?${qs.toString()}`, expiresInMs: WEB_HANDOFF_TTL_MS },
    { headers: { "cache-control": "no-store" } },
  );
}
