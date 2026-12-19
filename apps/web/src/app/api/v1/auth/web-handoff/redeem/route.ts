import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { isHandoffPath, sessionCookieFor } from "@/lib/session-cookie";
import { redeemWebHandoff } from "@/lib/web-handoff";

const NO_STORE = { "cache-control": "no-store", "referrer-policy": "no-referrer" };

/** Uses a one-time app handoff code: sets the HttpOnly session cookie and redirects. */
export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const next = url.searchParams.get("next");
  const target = isHandoffPath(next) ? next : "/";
  const token = await redeemWebHandoff(prisma, url.searchParams.get("code") ?? "");
  const session = token
    ? await prisma.session.findUnique({ where: { token }, select: { expiresAt: true } })
    : null;
  const remaining = session ? Math.floor((session.expiresAt.getTime() - Date.now()) / 1000) : 0;
  if (!token || remaining <= 0) {
    // Expired or reused link: the normal sign-in page, then back to the page.
    const login = `/login?${new URLSearchParams({ next: target }).toString()}`;
    return new Response(null, { status: 303, headers: { ...NO_STORE, location: login } });
  }
  const cookie = await sessionCookieFor(token, remaining);
  return new Response(null, {
    status: 303,
    headers: { ...NO_STORE, location: target, "set-cookie": cookie.header },
  });
}
