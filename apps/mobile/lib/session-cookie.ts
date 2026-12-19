import * as SecureStore from "expo-secure-store";
import type { MeResponse } from "@docbook/shared-types";

const COOKIE_KEY = "docbook_cookie";
const SESSION_CACHE_KEY = "docbook_session_data";
const ME_CACHE_KEY = "docbook_me";
const SESSION_COOKIE = "better-auth.session_token";

type CookieJar = Record<
  string,
  { value: string; expires: string | null }
>;

function parseJar(raw: string | null): CookieJar {
  if (!raw) return {};
  try {
    return JSON.parse(raw) as CookieJar;
  } catch {
    return {};
  }
}

/** Persist a Better Auth session token into the Expo SecureStore cookie jar. */
export async function persistSessionToken(
  token: string,
  maxAgeSeconds = 7 * 24 * 60 * 60,
  /** Server-given cookie name (it carries a __Secure- prefix over HTTPS). */
  cookieName: string = SESSION_COOKIE,
) {
  const jar = parseJar(await SecureStore.getItemAsync(COOKIE_KEY));
  jar[cookieName] = {
    value: token,
    expires: new Date(Date.now() + maxAgeSeconds * 1000).toISOString(),
  };
  await SecureStore.setItemAsync(COOKIE_KEY, JSON.stringify(jar));
}

export async function clearSessionCookieJar() {
  await Promise.all([
    SecureStore.setItemAsync(COOKIE_KEY, "{}"),
    SecureStore.setItemAsync(SESSION_CACHE_KEY, "{}"),
    SecureStore.deleteItemAsync(ME_CACHE_KEY),
  ]);
}

/** Last good /me payload, so an offline start keeps the user signed in. */
export async function readCachedMe(): Promise<MeResponse | null> {
  try {
    const raw = await SecureStore.getItemAsync(ME_CACHE_KEY);
    return raw ? (JSON.parse(raw) as MeResponse) : null;
  } catch {
    return null;
  }
}

export async function writeCachedMe(me: MeResponse | null) {
  try {
    if (me) await SecureStore.setItemAsync(ME_CACHE_KEY, JSON.stringify(me));
    else await SecureStore.deleteItemAsync(ME_CACHE_KEY);
  } catch {
    // cache is best-effort
  }
}
