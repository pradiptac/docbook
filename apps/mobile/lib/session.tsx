import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { MeResponse, UserRole } from "@docbook/shared-types";
import { ApiClientError } from "@docbook/api-client";
import { api } from "./api";
import { authClient } from "./auth-client";
import { registerForPushNotifications, unregisterPushToken } from "./push";

type SessionState = {
  loading: boolean;
  me: MeResponse | null;
  roles: UserRole[];
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [pushToken, setPushToken] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const payload = await api.getMe();
      setMe(payload);
    } catch (error) {
      // Only drop the session on auth failure — keep last me on network/5xx.
      if (error instanceof ApiClientError && error.status === 401) {
        setMe(null);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const session = await authClient.getSession();
        if (!cancelled && session.data?.session) {
          await refresh();
        } else if (!cancelled) {
          setMe(null);
        }
      } catch {
        if (!cancelled) setMe(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  useEffect(() => {
    if (!me) return;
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
  }, [me?.user.id]);

  const signOut = useCallback(async () => {
    await unregisterPushToken(pushToken);
    setPushToken(null);
    try {
      await authClient.signOut();
    } catch {
      // ignore — still clear local me
    }
    try {
      await api.logout();
    } catch {
      // cookie may already be gone
    }
    setMe(null);
  }, [pushToken]);

  const value = useMemo<SessionState>(
    () => ({
      loading,
      me,
      roles: me?.roles ?? [],
      refresh,
      signOut,
    }),
    [loading, me, refresh, signOut],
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
