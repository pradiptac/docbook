"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  DEFAULT_THEME_ID,
  DOCBOOK_THEMES,
  THEME_COOKIE,
  THEME_STORAGE_KEY,
  isThemeId,
  resolveThemeId,
  type ThemeId,
} from "@/lib/themes";

type ThemeContextValue = {
  theme: ThemeId;
  setTheme: (next: ThemeId) => void;
  themes: typeof DOCBOOK_THEMES;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

// <html data-theme> is the source of truth: the pre-paint script sets it from
// the cookie, and setTheme writes it, so both the static-shell and the
// cookie-aware provider trees stay in sync.
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}

function readDomTheme(): ThemeId {
  return resolveThemeId(document.documentElement.dataset.theme);
}

function persistTheme(theme: ThemeId) {
  document.documentElement.dataset.theme = theme;
  document.cookie = `${THEME_COOKIE}=${theme}; Max-Age=31536000; Path=/; SameSite=Lax`;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* storage unavailable (private mode) — cookie is enough */
  }
}

export function ThemeProvider({
  initialTheme,
  children,
}: {
  /** Server-resolved cookie value; omitted in the static shell. */
  initialTheme?: ThemeId;
  children: ReactNode;
}) {
  const theme = useSyncExternalStore(
    subscribe,
    readDomTheme,
    () => initialTheme ?? DEFAULT_THEME_ID,
  );

  const setTheme = useCallback((next: ThemeId) => {
    if (!isThemeId(next)) return;
    const root = document.documentElement;
    root.classList.add("db-theme-tween");
    persistTheme(next);
    window.setTimeout(() => {
      root.classList.remove("db-theme-tween");
    }, 200);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme, themes: DOCBOOK_THEMES }),
    [theme, setTheme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return ctx;
}
