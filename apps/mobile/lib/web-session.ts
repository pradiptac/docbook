import { API_BASE_URL } from "./config";

export const API_ORIGIN = new URL(API_BASE_URL).origin;

/**
 * Script that copies the session cookies into the WebView cookie store, so
 * the web page's own fetch() calls are signed in. Runs only on the Docbook
 * origin. The first request also carries them as a header.
 */
export function cookieInjection(cookieHeader: string) {
  const secure = API_ORIGIN.startsWith("https:");
  const cookies = cookieHeader
    .split(/;\s*/)
    .filter((c) => c.includes("="))
    .map((c) => `${c}; path=/; samesite=lax${secure ? "; secure" : ""}`);
  return `(function(){try{if(location.origin===${JSON.stringify(
    API_ORIGIN,
  )}){${JSON.stringify(cookies)}.forEach(function(c){document.cookie=c;});}}catch(e){}})();true;`;
}

/** Path + query of a Docbook URL (absolute or relative), or null for other sites. */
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
const ALLOWED_PREFIXES = ["/patient", "/doctor", "/clinic", "/admin", "/video", "/pay", "/lobby", "/help", "/legal", "/privacy", "/terms"];

export function isAllowedPortalPath(path: string) {
  if (!path.startsWith("/") || path.startsWith("//")) return false;
  const pathname = path.split(/[?#]/)[0] ?? "";
  if (pathname.includes("..")) return false;
  return ALLOWED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Route of the signed-in web screen for a Docbook web page. */
export function webScreenHref(path: string, title: string) {
  const qs = new URLSearchParams({ path, title });
  return `/web?${qs.toString()}`;
}
