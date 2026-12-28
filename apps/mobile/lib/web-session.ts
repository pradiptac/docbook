import { ApiClientError } from "@docbook/api-client";
import { api } from "./api";
import { API_BASE_URL } from "./config";

export const API_ORIGIN = new URL(API_BASE_URL).origin;

/**
 * Signed-in address for a DoctorX web page in the in-app browser: a one-time
 * handoff link. The server answers it by setting the HttpOnly session cookie
 * and redirecting to `path`, so the cookie never passes through page scripts.
 * Returns null when the app session has ended.
 */
export async function signedInWebUrl(path: string): Promise<string | null> {
  try {
    const { url } = await api.createWebHandoff(path);
    const full = new URL(url, API_BASE_URL);
    return full.origin === API_ORIGIN ? full.toString() : null;
  } catch (err) {
    if (err instanceof ApiClientError && err.status === 401) return null;
    throw err;
  }
}

/** Path + query of a DoctorX URL (absolute or relative), or null for other sites. */
export function docbookPath(urlOrPath: string): string | null {
  try {
    const url = new URL(urlOrPath, API_BASE_URL);
    if (url.origin !== API_ORIGIN) return null;
    return `${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}

/** Web sections the in-app web screen may open (signed-in portal pages). */
const ALLOWED_PREFIXES = ["/patient", "/doctor", "/clinic", "/admin", "/partner", "/coordinator", "/video", "/pay", "/lobby", "/help", "/legal", "/privacy", "/terms"];

export function isAllowedPortalPath(path: string) {
  if (!path.startsWith("/") || path.startsWith("//")) return false;
  const pathname = path.split(/[?#]/)[0] ?? "";
  if (pathname.includes("..")) return false;
  return ALLOWED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Route of the signed-in web screen for a DoctorX web page. */
export function webScreenHref(path: string, title: string) {
  const qs = new URLSearchParams({ path, title });
  return `/web?${qs.toString()}`;
}
