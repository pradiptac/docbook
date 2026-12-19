/**
 * Partner browser CORS / Better Auth trusted origins (D-047).
 * Comma-separated HTTPS origins in DOCBOOK_CORS_ORIGINS or DOCBOOK_TRUSTED_ORIGINS.
 */

type EnvLike = Record<string, string | undefined>;

export function parseCorsOrigins(env: EnvLike = process.env): string[] {
  const raw =
    env.DOCBOOK_CORS_ORIGINS?.trim() ||
    env.DOCBOOK_TRUSTED_ORIGINS?.trim() ||
    "";
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function defaultAppOrigins(env: EnvLike = process.env): string[] {
  const app =
    env.BETTER_AUTH_URL?.trim() ||
    env.NEXT_PUBLIC_APP_URL?.trim() ||
    "http://localhost:3000";
  const origins = new Set<string>([app]);
  // Local dev servers are trusted only outside production: in production any
  // page on a visitor's own machine could otherwise make signed-in calls.
  if (env.NODE_ENV !== "production") {
    for (const o of [
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "http://localhost:8081",
      "http://127.0.0.1:8081",
    ]) {
      origins.add(o);
    }
  }
  return [...origins];
}

/** Origins allowed for credentialed browser API calls + Better Auth. */
export function resolveTrustedOrigins(env: EnvLike = process.env): string[] {
  return [
    ...defaultAppOrigins(env),
    ...parseCorsOrigins(env),
    "docbook://",
    // Expo Go / dev builds only; the store app uses docbook://.
    ...(env.NODE_ENV !== "production" ? ["exp://"] : []),
  ];
}

export function isOriginAllowed(
  origin: string | null,
  env: EnvLike = process.env,
): boolean {
  if (!origin) return false;
  const allowed = new Set(resolveTrustedOrigins(env));
  if (allowed.has(origin)) return true;
  // Expo / custom schemes may send partial matches already listed as prefixes
  for (const entry of allowed) {
    if (entry.endsWith("://") && origin.startsWith(entry)) return true;
  }
  return false;
}
