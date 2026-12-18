export const THEME_COOKIE = "docbook_theme";
export const THEME_STORAGE_KEY = "docbook_theme";

/**
 * Each id must have a matching `[data-theme="<id>"]` token block in
 * globals.css; swatches render from those tokens, not from values here.
 */
export type ThemeDefinition = {
  id: string;
  label: string;
  description: string;
};

export const DOCBOOK_THEMES = [
  {
    id: "docbook-teal",
    label: "Docbook Teal",
    description: "Calm teal brand accents on neutral surfaces.",
  },
  {
    id: "astryx-mono",
    label: "Astryx Mono",
    description: "Monochrome ink accents, no brand hue.",
  },
  {
    id: "clinical-indigo",
    label: "Clinical Indigo",
    description: "Crisp indigo accents on cool clinical paper.",
  },
  {
    id: "warm-sage",
    label: "Warm Sage",
    description: "Sage accents on warm sand surfaces.",
  },
  {
    id: "docbook-dark",
    label: "Midnight Dark",
    description: "Deep charcoal surfaces with a cyan accent.",
  },
] as const satisfies readonly ThemeDefinition[];

export type ThemeId = (typeof DOCBOOK_THEMES)[number]["id"];

export const DEFAULT_THEME_ID: ThemeId = "docbook-teal";

export const THEME_IDS: readonly ThemeId[] = DOCBOOK_THEMES.map((t) => t.id);

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && (THEME_IDS as readonly string[]).includes(value);
}

export function resolveThemeId(value: unknown): ThemeId {
  return isThemeId(value) ? value : DEFAULT_THEME_ID;
}

export function getTheme(id: ThemeId) {
  return DOCBOOK_THEMES.find((t) => t.id === id) ?? DOCBOOK_THEMES[0];
}

/**
 * Inline pre-paint script for <head>: applies the cookie theme (falling back
 * to localStorage) to <html> before first paint so the static shell never
 * flashes the default theme.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var ok=${JSON.stringify(
  THEME_IDS,
)};var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=([^;]*)/);var v=m?decodeURIComponent(m[1]):null;if(!v||ok.indexOf(v)===-1){v=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});}if(v&&ok.indexOf(v)!==-1){document.documentElement.dataset.theme=v;}}catch(e){}})();`;
