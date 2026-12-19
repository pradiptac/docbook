import type { Href } from "expo-router";

/** Only same-app paths ("/book/abc"), never "//host" or "scheme:" URLs. */
export function safeReturnPath(next: unknown): Href | null {
  if (typeof next !== "string") return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("://")) {
    return null;
  }
  return next as Href;
}

/** Login route that comes back to `path` after sign-in. */
export function loginHref(path: string): Href {
  return `/(auth)/login?next=${encodeURIComponent(path)}` as Href;
}
