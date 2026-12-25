import { useCallback, useEffect, useRef, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { ApiClientError } from "@docbook/api-client";
import { useSession } from "./session";
import { readOffline, saveOffline } from "./offline-store";

/** Readable message for an API or network failure. */
export function errorMessage(err: unknown, fallback: string) {
  if (err instanceof ApiClientError) return err.message;
  // Our own readable errors (plain Error); network failures are TypeErrors.
  if (err instanceof Error && err.name === "Error" && err.message) return err.message;
  return fallback;
}

export function isUnauthorized(err: unknown) {
  return err instanceof ApiClientError && err.status === 401;
}

/**
 * Turns an error into a message; a 401 (session gone) re-checks the session
 * and returns the user to sign-in.
 */
export function useErrorHandler() {
  const { refresh } = useSession();
  return useCallback(
    (err: unknown, fallback: string) => {
      if (isUnauthorized(err)) {
        void refresh().finally(() => router.replace("/(auth)/login"));
        return "Your session has ended. Please sign in again.";
      }
      return errorMessage(err, fallback);
    },
    [refresh],
  );
}

export type LoadState<T> = {
  data: T | null;
  loading: boolean;
  /** True only while refreshing data that is already shown. */
  refreshing: boolean;
  error: string | null;
  /** `silent` refreshes without a spinner (used by polling). */
  reload: (opts?: { silent?: boolean }) => Promise<void>;
  setData: (next: T | null | ((prev: T | null) => T | null)) => void;
  /** Plan H3: set while the screen shows the copy saved on the phone (ISO time it was saved). */
  savedAt: string | null;
};

/**
 * Loads data when the screen gains focus (and on `deps` change), with
 * loading, error + retry and 401 handling.
 */
export function useLoad<T>(
  fn: () => Promise<T>,
  deps: unknown[],
  options: {
    fallback?: string;
    enabled?: boolean;
    pollMs?: number;
    /** Plan H3: keep the last result on the phone under this name and show it when there is no signal. */
    offlineKey?: string;
  } = {},
): LoadState<T> {
  const { fallback = "Could not load this. Check your connection.", enabled = true, pollMs, offlineKey } = options;
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const showingSaved = useRef(false);
  const handle = useErrorHandler();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const live = useRef(true);
  const hasData = useRef(false);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  // New inputs (another day, member, page …) show a fresh loading state
  // rather than the previous result under a refresh spinner.
  const key = JSON.stringify(deps);
  const loadedKey = useRef<string | null>(null);

  const seq = useRef(0);

  const reload = useCallback(async (opts: { silent?: boolean } = {}) => {
    if (!enabled) return;
    const mine = ++seq.current;
    if (hasData.current && loadedKey.current === key) {
      if (!opts.silent) setRefreshing(true);
    } else {
      hasData.current = false;
      setData(null);
      setLoading(true);
    }
    if (!opts.silent) setError(null);
    // Nothing on screen yet: show the saved copy straight away, then refresh it.
    if (offlineKey && !hasData.current) {
      const saved = await readOffline<T>(offlineKey);
      if (saved && live.current && mine === seq.current && !hasData.current) {
        hasData.current = true;
        loadedKey.current = key;
        showingSaved.current = true;
        setData(saved.data);
        setSavedAt(saved.savedAt);
        setLoading(false);
      }
    }
    try {
      const next = await fnRef.current();
      if (!live.current || mine !== seq.current) return;
      hasData.current = true;
      loadedKey.current = key;
      showingSaved.current = false;
      setSavedAt(null);
      setError(null);
      setData(next);
      if (offlineKey) void saveOffline(offlineKey, next);
    } catch (err) {
      // A failed background refresh keeps what is already on screen, and so
      // does any failure while the saved copy is shown (it says how old it is).
      const keep = (opts.silent || showingSaved.current) && hasData.current && loadedKey.current === key;
      if (live.current && mine === seq.current && !keep) setError(handle(err, fallback));
    } finally {
      if (live.current && mine === seq.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [enabled, fallback, handle, key, offlineKey]);

  useFocusEffect(
    useCallback(() => {
      // Coming back to a screen refreshes quietly; pull-to-refresh shows the spinner.
      void reload({ silent: true });
      if (!pollMs) return undefined;
      const id = setInterval(() => void reload({ silent: true }), pollMs);
      return () => clearInterval(id);
    }, [reload, pollMs]),
  );

  return { data, loading, refreshing, error, reload, setData, savedAt };
}
