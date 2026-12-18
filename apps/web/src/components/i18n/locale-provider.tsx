"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import {
  LOCALE_COOKIE,
  LOCALE_LABELS,
  LOCALES,
  t as translate,
  type Locale,
  type MessageKey,
} from "@docbook/i18n";

type LocaleContextValue = {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (key: MessageKey, params?: Record<string, string | number>) => string;
  pending: boolean;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

function writeCookie(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

export function LocaleProvider({
  initialLocale,
  persistInitial = true,
  children,
}: {
  initialLocale: Locale;
  /** False when the locale is only the default, so a later sign-in can still apply the profile's preference. */
  persistInitial?: boolean;
  children: ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [pending, startTransition] = useTransition();

  // Persist the server-resolved locale (cookie or profile) so later tabs
  // and roles don't land on a different language without an explicit switch.
  useEffect(() => {
    if (persistInitial) writeCookie(initialLocale);
  }, [initialLocale, persistInitial]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    writeCookie(next);
    startTransition(() => {
      void fetch("/api/v1/me/locale", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ locale: next }),
      }).catch(() => {
        /* guest — cookie is enough */
      });
      window.location.reload();
    });
  }, []);

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      setLocale,
      pending,
      t: (key, params) => translate(locale, key, params),
    }),
    [locale, setLocale, pending],
  );

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error("useLocale must be used within LocaleProvider");
  }
  return ctx;
}

export function useT() {
  return useLocale().t;
}

export { LOCALES, LOCALE_LABELS };
