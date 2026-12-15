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
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";

const STORE_KEY = "docbook.locale";

type LocaleContextValue = {
  locale: Locale;
  setLocale: (next: Locale) => Promise<void>;
  t: (key: MessageKey, params?: Record<string, string | number>) => string;
  ready: boolean;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const { me } = useSession();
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

  // Prefer server preference when signed in (cross-device sync).
  useEffect(() => {
    if (!me?.user.preferredLocale) return;
    const next = resolveLocale(me.user.preferredLocale);
    setLocaleState(next);
    void SecureStore.setItemAsync(STORE_KEY, next).catch(() => {});
  }, [me?.user.preferredLocale]);

  const setLocale = useCallback(async (next: Locale) => {
    setLocaleState(next);
    try {
      await SecureStore.setItemAsync(STORE_KEY, next);
    } catch {
      /* noop */
    }
    try {
      await api.updatePreferredLocale(next);
    } catch {
      /* guest or offline — local preference still applies */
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
