import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import * as SecureStore from "expo-secure-store";
import {
  DEFAULT_LOCALE,
  LOCALE_LABELS,
  LOCALES,
  resolveLocale,
  t as translate,
  type Locale,
  type MessageKey,
} from "@docbook/i18n";
import { authClient } from "@/lib/auth-client";
import { API_BASE_URL } from "@/lib/config";

const STORE_KEY = "docbook.locale";

type LocaleContextValue = {
  locale: Locale;
  setLocale: (next: Locale) => Promise<void>;
  t: (key: MessageKey, params?: Record<string, string | number>) => string;
  ready: boolean;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await SecureStore.getItemAsync(STORE_KEY);
        if (!cancelled && stored) setLocaleState(resolveLocale(stored));
      } catch {
        /* noop */
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setLocale = useCallback(async (next: Locale) => {
    setLocaleState(next);
    try {
      await SecureStore.setItemAsync(STORE_KEY, next);
    } catch {
      /* noop */
    }
    try {
      const cookie = await authClient.getCookie();
      await fetch(`${API_BASE_URL}/api/v1/me/locale`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          ...(cookie ? { cookie } : {}),
        },
        body: JSON.stringify({ locale: next }),
      });
    } catch {
      /* guest or offline */
    }
  }, []);

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      setLocale,
      ready,
      t: (key, params) => translate(locale, key, params),
    }),
    [locale, setLocale, ready],
  );

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error("useLocale requires LocaleProvider");
  return ctx;
}

export function useT() {
  return useLocale().t;
}

export { LOCALES, LOCALE_LABELS };
