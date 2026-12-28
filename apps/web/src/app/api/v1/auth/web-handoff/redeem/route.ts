import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { isHandoffPath, sessionCookieFor } from "@/lib/session-cookie";
import { getSession } from "@/lib/session";
import { isAppWebView, redeemWebHandoff } from "@/lib/web-handoff";

const NO_STORE = { "cache-control": "no-store", "referrer-policy": "no-referrer" };

const OTHER_ACCOUNT = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Another account is signed in | DoctorX</title><body style="font:16px/1.5 system-ui;max-width:28rem;margin:15vh auto;padding:0 1.25rem"><h1 style="font-size:1.35rem">Another account is signed in here</h1><p>This browser is signed in to DoctorX with a different account, so we left it as it is. Sign out here first, then open the page from the app again.</p><p><a href="/">Go to DoctorX</a></p></body></html>`;

/** Uses a one-time app handoff code: sets the HttpOnly session cookie and redirects. */
export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const next = url.searchParams.get("next");
  const target = isHandoffPath(next) ? next : "/";
  const login = () =>
    new Response(null, { status: 303, headers: { ...NO_STORE, location: `/login?${new URLSearchParams({ next: target }).toString()}` } });
  // The app opens the link itself. A link on another website could sign a
  // visitor in to somebody else's account.
  if (request.headers.get("sec-fetch-site") === "cross-site") return login();
  const token = await redeemWebHandoff(prisma, url.searchParams.get("code") ?? "");
  const session = token
    ? await prisma.session.findUnique({ where: { token }, select: { expiresAt: true, userId: true } })
    : null;
  const remaining = session ? Math.floor((session.expiresAt.getTime() - Date.now()) / 1000) : 0;
  // Expired or reused link: the normal sign-in page, then back to the page.
  if (!token || !session || remaining <= 0) return login();
  // Inside the app the app's own account always wins. A browser may be in use
  // by somebody else: say so, and leave their sign-in alone.
  if (!isAppWebView(request.headers.get("user-agent"))) {
    const current = await getSession();
    if (current && current.user.id !== session.userId) {
      return new Response(OTHER_ACCOUNT, { status: 409, headers: { ...NO_STORE, "content-type": "text/html; charset=utf-8" } });
    }
  }
  const cookie = await sessionCookieFor(token, remaining);
  return new Response(null, {
    status: 303,
    headers: { ...NO_STORE, location: target, "set-cookie": cookie.header },
  });
}
