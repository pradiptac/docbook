import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import {
  activeTheme,
  applyTheme,
  colors,
  isThemeKey,
  saveTheme,
  THEMES,
  type Palette,
  type ThemeDef,
  type ThemeKey,
} from "@/lib/theme";

/**
 * The app's colour theme. The saved choice is read before the first render
 * (lib/theme.ts applies it on import); switching copies the new tokens into
 * the shared `colors`/`hues` objects and bumps `theme`, which the root layout
 * uses as a key so every screen redraws with the new colours.
 */
type Ctx = {
  theme: ThemeKey;
  def: ThemeDef;
  colors: Palette;
  themes: ThemeDef[];
  setTheme: (key: ThemeKey) => void;
  /** Applies a theme without saving it to the account (used when the account's choice arrives). */
  showTheme: (key: ThemeKey) => void;
  /** Set while signed in, so a new choice is also saved to the account. */
  remote: { current: boolean };
};

const ColorThemeContext = createContext<Ctx | null>(null);

export function ColorThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeKey>(() => activeTheme().key);
  const remote = useRef(false);

  const showTheme = useCallback((key: ThemeKey) => {
    if (key === activeTheme().key) return;
    applyTheme(key);
    setThemeState(key);
    void saveTheme(key);
  }, []);

  const setTheme = useCallback(
    (key: ThemeKey) => {
      showTheme(key);
      // Offline or signed out: the choice stays on this phone.
      if (remote.current) void api.setMyColorTheme(key).catch(() => null);
    },
    [showTheme],
  );

  const value = useMemo<Ctx>(
    () => ({ theme, def: activeTheme(), colors: { ...colors }, themes: THEMES, setTheme, showTheme, remote }),
    [theme, setTheme, showTheme],
  );

  return <ColorThemeContext.Provider value={value}>{children}</ColorThemeContext.Provider>;
}

export function useColorTheme(): Ctx {
  const ctx = useContext(ColorThemeContext);
  if (!ctx) throw new Error("useColorTheme needs ColorThemeProvider");
  return ctx;
}

/**
 * Inside SessionProvider: once signed in, a theme saved on the account (shared with
 * the web, GET/PATCH /api/v1/me/color-theme) replaces the phone's; later
 * choices are saved to both. Offline, the phone's last choice applies.
 */
export function ColorThemeSync() {
  const { me, offline } = useSession();
  const { showTheme, remote } = useColorTheme();
  const userId = me?.user.id ?? null;

  useEffect(() => {
    remote.current = Boolean(userId) && !offline;
    if (!userId || offline) return;
    let live = true;
    void api
      .getMyColorTheme()
      .then((r) => {
        // A choice saved on the account wins; with none, the phone's own choice stays.
        if (live && r.saved && isThemeKey(r.colorTheme)) showTheme(r.colorTheme);
      })
      .catch(() => null);
    return () => {
      live = false;
    };
  }, [userId, offline, showTheme, remote]);

  return null;
}
