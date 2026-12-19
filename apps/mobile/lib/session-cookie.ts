import * as SecureStore from "expo-secure-store";

const COOKIE_KEY = "docbook_cookie";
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
  await SecureStore.setItemAsync(COOKIE_KEY, "{}");
}
