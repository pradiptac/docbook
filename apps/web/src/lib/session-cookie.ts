import { createHmac } from "node:crypto";
import { auth } from "@/lib/auth";

/**
 * A Better Auth session cookie for `token`: same name (with the __Secure-
 * prefix over HTTPS), HMAC signature and attributes as a password sign-in,
 * always HttpOnly so page scripts cannot read it.
 */
export async function sessionCookieFor(token: string, maxAgeSeconds?: number) {
  const ctx = await auth.$context;
  const name = ctx.authCookies.sessionToken.name;
  const opts = ctx.authCookies.sessionToken.attributes;
  const signature = createHmac("sha256", ctx.secret).update(token).digest("base64");
  const maxAge = Math.max(0, Math.floor(maxAgeSeconds ?? ctx.sessionConfig.expiresIn));
  const sameSite = String(opts.sameSite ?? "lax").toLowerCase();
  const value = encodeURIComponent(`${token}.${signature}`);
  const header = [
    `${name}=${value}`,
    `Path=${opts.path ?? "/"}`,
    "HttpOnly",
    `SameSite=${sameSite === "none" ? "None" : sameSite === "strict" ? "Strict" : "Lax"}`,
    `Max-Age=${maxAge}`,
    opts.secure ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
  return { name, value, maxAge, header };
}

/** Web sections the app may open signed in (mirrors apps/mobile/lib/web-session.ts). */
const HANDOFF_PREFIXES = ["/patient", "/doctor", "/clinic", "/admin", "/partner", "/coordinator", "/video", "/pay", "/lobby", "/help", "/legal", "/privacy", "/terms"];

/** True for a same-site portal path such as `/patient/invoices?x=1`. */
export function isHandoffPath(path: unknown): path is string {
  if (typeof path !== "string" || path.length > 512) return false;
  if (!path.startsWith("/") || path.startsWith("//") || /[\\\s]/.test(path)) return false;
  const pathname = path.split(/[?#]/)[0] ?? "";
  if (pathname.includes("..")) return false;
  return HANDOFF_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
