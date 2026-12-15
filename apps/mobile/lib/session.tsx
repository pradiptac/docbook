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

  const refresh = useCallback(async () => {
    try {
      const payload = await api.getMe();
      setMe(payload);
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        setMe(null);
      } else {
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

  const signOut = useCallback(async () => {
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
  }, []);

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
