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
import {
  DEFAULT_COLOR_THEME,
  applyColorTheme,
  isColorThemeId,
  resolveColorTheme,
  type ColorThemeId,
} from "@/lib/color-themes";

type ThemeContextValue = {
  theme: ThemeId;
  setTheme: (next: ThemeId) => void;
  themes: typeof DOCBOOK_THEMES;
  colorTheme: ColorThemeId;
  /** Applies at once; `save` also stores it on the signed-in account. */
  setColorTheme: (next: ColorThemeId, opts?: { save?: boolean }) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

// <html data-theme> is the source of truth: the pre-paint script sets it from
// the cookie, and setTheme writes it, so both the static-shell and the
// cookie-aware provider trees stay in sync.
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "data-color-theme"],
  });
  return () => observer.disconnect();
}

function readDomTheme(): ThemeId {
  return resolveThemeId(document.documentElement.dataset.theme);
}

function readDomColorTheme(): ColorThemeId {
  return resolveColorTheme(document.documentElement.dataset.colorTheme);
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

  const colorTheme = useSyncExternalStore(
    subscribe,
    readDomColorTheme,
    () => DEFAULT_COLOR_THEME,
  );

  const setColorTheme = useCallback(
    (next: ColorThemeId, opts?: { save?: boolean }) => {
      if (!isColorThemeId(next)) return;
      const root = document.documentElement;
      root.classList.add("db-theme-tween");
      // Colour themes recolour Docbook Teal and Midnight Dark only.
      if (!["docbook-teal", "docbook-dark"].includes(root.dataset.theme ?? "")) {
        persistTheme("docbook-teal");
      }
      applyColorTheme(next);
      window.setTimeout(() => root.classList.remove("db-theme-tween"), 200);
      if (opts?.save !== false) {
        void fetch("/api/v1/me/color-theme", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ colorTheme: next }),
        }).catch(() => {});
      }
    },
    [],
  );

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme, themes: DOCBOOK_THEMES, colorTheme, setColorTheme }),
    [theme, setTheme, colorTheme, setColorTheme],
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
