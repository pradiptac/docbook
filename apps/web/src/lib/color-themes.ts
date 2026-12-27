export const COLOR_THEME_COOKIE = "docbook_color_theme";
export const COLOR_THEME_STORAGE_KEY = "docbook_color_theme";

/**
 * Colour themes recolour Docbook Teal (light) and Midnight Dark through
 * `<html data-color-theme>`; each id has a token block in globals.css.
 * `docbook-teal` is the default and leaves the attribute off.
 * Swatch colours are for the picker only: [wash, accent].
 */
export const COLOR_THEMES = [
  { id: "docbook-teal", labelKey: "theme.cTeal", swatch: ["#E2F4F0", "#0E8077"] },
  { id: "minimal-white", labelKey: "theme.cWhite", swatch: ["#F6F7FA", "#3A68CF"] },
  { id: "pastel-peach", labelKey: "theme.cPeach", swatch: ["#FDEAE6", "#BC4A42"] },
  { id: "sleek-charcoal", labelKey: "theme.cCharcoal", swatch: ["#1E2230", "#F5C542"] },
  { id: "calm-blue", labelKey: "theme.cBlue", swatch: ["#E6EBFC", "#4263C9"] },
  { id: "soft-green", labelKey: "theme.cGreen", swatch: ["#E6F1EA", "#3D7A64"] },
  { id: "neutral-beige", labelKey: "theme.cBeige", swatch: ["#F8EFE4", "#8C6241"] },
] as const;

export type ColorThemeId = (typeof COLOR_THEMES)[number]["id"];

export const DEFAULT_COLOR_THEME: ColorThemeId = "docbook-teal";

export const COLOR_THEME_IDS: readonly ColorThemeId[] = COLOR_THEMES.map((t) => t.id);

export function isColorThemeId(value: unknown): value is ColorThemeId {
  return typeof value === "string" && (COLOR_THEME_IDS as readonly string[]).includes(value);
}

export function resolveColorTheme(value: unknown): ColorThemeId {
  return isColorThemeId(value) ? value : DEFAULT_COLOR_THEME;
}

/** Writes the attribute (off for the default), the cookie and local storage. */
export function applyColorTheme(id: ColorThemeId) {
  const root = document.documentElement;
  if (id === DEFAULT_COLOR_THEME) delete root.dataset.colorTheme;
  else root.dataset.colorTheme = id;
  document.cookie = `${COLOR_THEME_COOKIE}=${id}; Max-Age=31536000; Path=/; SameSite=Lax`;
  try {
    window.localStorage.setItem(COLOR_THEME_STORAGE_KEY, id);
  } catch {
    /* storage unavailable: the cookie is enough */
  }
}

/** Pre-paint: sets data-color-theme from the cookie (or local storage). */
export const COLOR_THEME_INIT_SCRIPT = `(function(){try{var ok=${JSON.stringify(
  COLOR_THEME_IDS,
)};var m=document.cookie.match(/(?:^|; )${COLOR_THEME_COOKIE}=([^;]*)/);var v=m?decodeURIComponent(m[1]):null;if(!v||ok.indexOf(v)===-1){v=localStorage.getItem(${JSON.stringify(
  COLOR_THEME_STORAGE_KEY,
)});}if(v&&ok.indexOf(v)!==-1&&v!==${JSON.stringify(DEFAULT_COLOR_THEME)}){document.documentElement.dataset.colorTheme=v;}}catch(e){}})();`;
