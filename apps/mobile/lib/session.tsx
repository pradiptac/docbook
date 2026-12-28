import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import * as Network from "expo-network";
import type { MeResponse, UserRole } from "@docbook/shared-types";
import { ApiClientError } from "@docbook/api-client";
import { api } from "./api";
import { authClient } from "./auth-client";
import { clearOpenedFiles } from "./files";
import { registerForPushNotifications, unregisterPushToken } from "./push";
import { clearOffline, setOfflineScope } from "./offline-store";
import { resetOutbox, useOutboxSync } from "./outbox";
import {
  clearSessionCookieJar,
  readCachedMe,
  writeCachedMe,
} from "./session-cookie";

type SessionState = {
  loading: boolean;
  me: MeResponse | null;
  roles: UserRole[];
  /**
   * True while a stored session could not be checked (offline / server down).
   * The stored session is kept; we retry until the server answers.
   */
  offline: boolean;
  refresh: () => Promise<void>;
  /** Load /me right after sign-in. Throws a readable error on failure. */
  completeSignIn: () => Promise<MeResponse>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionState | null>(null);

function isAuthFailure(error: unknown) {
  return error instanceof ApiClientError && error.status === 401;
}

/** Unexpired session cookie in the SecureStore jar (no network needed). */
async function hasStoredSession() {
  try {
    const cookie = await authClient.getCookie();
    return /session_token=/.test(cookie ?? "");
  } catch {
    return false;
  }
}

const RETRY_DELAYS_MS = [3_000, 10_000, 30_000, 60_000];

export function SessionProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [offline, setOffline] = useState(false);
  const [pushToken, setPushToken] = useState<string | null>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryAttempt = useRef(0);
  const signingOut = useRef(false);

  const dropSession = useCallback(async () => {
    setMe(null);
    setOffline(false);
    // Plan H3: saved copies and unsent changes belong to this account only.
    setOfflineScope(null);
    resetOutbox();
    clearOpenedFiles();
    await clearOffline();
    await clearSessionCookieJar().catch(() => null);
  }, []);

  // Saved copies and the offline queue follow the signed-in account.
  const userId = me?.user.id ?? null;
  useEffect(() => {
    setOfflineScope(userId);
    resetOutbox();
  }, [userId]);
  useOutboxSync(Boolean(userId) && !offline);

  /**
   * Check the stored session against the server.
   * - 200: signed in (cache /me for offline starts).
   * - 401: the session is really gone → sign out locally.
   * - anything else (network, 5xx): unknown → keep the stored session.
   */
  const check = useCallback(async (): Promise<"ok" | "signed_out" | "unknown"> => {
    if (!(await hasStoredSession())) {
      setMe(null);
      setOffline(false);
      return "signed_out";
    }
    try {
      const payload = await api.getMe();
      if (signingOut.current) return "signed_out";
      setMe(payload);
      setOffline(false);
      retryAttempt.current = 0;
      void writeCachedMe(payload);
      return "ok";
    } catch (error) {
      if (isAuthFailure(error)) {
        await dropSession();
        return "signed_out";
      }
      const cached = await readCachedMe();
      setMe((current) => current ?? cached);
      setOffline(true);
      return "unknown";
    }
  }, [dropSession]);

  const scheduleRetry = useCallback(() => {
    if (retryTimer.current) clearTimeout(retryTimer.current);
    const delay =
      RETRY_DELAYS_MS[Math.min(retryAttempt.current, RETRY_DELAYS_MS.length - 1)];
    retryAttempt.current += 1;
    retryTimer.current = setTimeout(() => {
      void check().then((r) => {
        if (r === "unknown") scheduleRetry();
      });
    }, delay);
  }, [check]);

  const refresh = useCallback(async () => {
    const result = await check();
    if (result === "unknown") scheduleRetry();
  }, [check, scheduleRetry]);

  const completeSignIn = useCallback(async () => {
    signingOut.current = false;
    try {
      const payload = await api.getMe();
      setMe(payload);
      setOffline(false);
      void writeCachedMe(payload);
      return payload;
    } catch (error) {
      if (isAuthFailure(error)) {
        throw new Error(
          "You were signed in, but the session was not accepted. Please try again.",
        );
      }
      throw new Error(
        error instanceof ApiClientError
          ? error.message
          : "Signed in, but we could not load your account. Check your connection and try again.",
      );
    }
  }, []);

  // Startup: never sign out just because the network is down.
  useEffect(() => {
    let cancelled = false;
    // Health files opened last time do not stay on the phone.
    clearOpenedFiles();
    (async () => {
      setLoading(true);
      try {
        const result = await check();
        if (!cancelled && result === "unknown") scheduleRetry();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      if (retryTimer.current) clearTimeout(retryTimer.current);
    };
  }, [check, scheduleRetry]);

  // While offline, retry as soon as the device reconnects or comes to front.
  useEffect(() => {
    if (!offline) return;
    const retryNow = () => {
      if (retryTimer.current) clearTimeout(retryTimer.current);
      void check().then((r) => {
        if (r === "unknown") scheduleRetry();
      });
    };
    const net = Network.addNetworkStateListener((state) => {
      if (state.isConnected && state.isInternetReachable !== false) retryNow();
    });
    const app = AppState.addEventListener("change", (s) => {
      if (s === "active") retryNow();
    });
    return () => {
      net.remove();
      app.remove();
    };
  }, [offline, check, scheduleRetry]);

  useEffect(() => {
    if (!me || offline) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await registerForPushNotifications();
        if (!cancelled) setPushToken(token);
      } catch {
        // Push is optional — simulators / denied permission are fine.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [me?.user.id, offline]);

  const signOut = useCallback(async () => {
    signingOut.current = true;
    if (retryTimer.current) clearTimeout(retryTimer.current);
    try {
      // Needs the cookie, so it runs before anything clears the jar.
      await unregisterPushToken(pushToken);
      // Revokes the session server-side; Better Auth's client also clears
      // its own cache for /sign-out.
      await authClient.signOut();
    } catch {
      // Offline or already revoked — local sign-out still happens below.
    } finally {
      setPushToken(null);
      await dropSession();
    }
  }, [pushToken, dropSession]);

  const value = useMemo<SessionState>(
    () => ({
      loading,
      me,
      roles: me?.roles ?? [],
      offline,
      refresh,
      completeSignIn,
      signOut,
    }),
    [loading, me, offline, refresh, completeSignIn, signOut],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within SessionProvider");
  return ctx;
}
