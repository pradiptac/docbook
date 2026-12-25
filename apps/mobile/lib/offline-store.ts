import { Platform } from "react-native";
import { Directory, File, Paths } from "expo-file-system";

/**
 * Plan H3: the last copy of a few screens (prescriptions, medicines, the
 * emergency card, upcoming visits) saved on the phone, so they stay readable
 * with no signal. Kept per account and wiped on sign-out.
 */
export type Saved<T> = { savedAt: string; data: T };

let scope: string | null = null;

/** Set from the session: only the signed-in account's copies are read or written. */
export function setOfflineScope(userId: string | null) {
  scope = userId;
}

const WEB_PREFIX = "db-offline:";
const isWeb = Platform.OS === "web";

function folder() {
  const d = new Directory(Paths.document, "offline");
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

function name(key: string) {
  return `${scope}-${key.replace(/[^\w.-]+/g, "_")}.json`;
}

export async function saveOffline<T>(key: string, data: T): Promise<void> {
  if (!scope) return;
  const body = JSON.stringify({
    savedAt: new Date().toISOString(),
    data,
  } satisfies Saved<T>);
  try {
    if (isWeb) globalThis.localStorage?.setItem(WEB_PREFIX + name(key), body);
    else new File(folder(), name(key)).write(body);
  } catch {
    // A full disk only means no offline copy.
  }
}

export async function readOffline<T>(key: string): Promise<Saved<T> | null> {
  if (!scope) return null;
  try {
    let raw: string | null = null;
    if (isWeb)
      raw = globalThis.localStorage?.getItem(WEB_PREFIX + name(key)) ?? null;
    else {
      const f = new File(folder(), name(key));
      raw = f.exists ? await f.text() : null;
    }
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Saved<T>;
    return parsed && typeof parsed.savedAt === "string" ? parsed : null;
  } catch {
    return null;
  }
}

export async function removeOffline(key: string): Promise<void> {
  if (!scope) return;
  try {
    if (isWeb) globalThis.localStorage?.removeItem(WEB_PREFIX + name(key));
    else {
      const f = new File(folder(), name(key));
      if (f.exists) f.delete();
    }
  } catch {
    /* nothing saved */
  }
}

/** Sign-out: every saved copy and queued action on this phone goes. */
export async function clearOffline(): Promise<void> {
  try {
    if (isWeb) {
      const ls = globalThis.localStorage;
      if (!ls) return;
      for (let i = ls.length - 1; i >= 0; i--) {
        const k = ls.key(i);
        if (k?.startsWith(WEB_PREFIX)) ls.removeItem(k);
      }
    } else {
      const d = new Directory(Paths.document, "offline");
      if (d.exists) d.delete();
    }
  } catch {
    /* already gone */
  }
}
