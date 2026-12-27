import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

/**
 * DoctorX mobile design tokens. Seven colour themes share one set of token
 * names; "teal" is the default and matches the web front page. Screens read
 * the live `colors`, `wash`, `shadow` and `hues` objects below: switching
 * theme updates them in place (see `applyTheme`) and the ThemeProvider
 * re-renders the app. Keep new colours here, never inline.
 */
export type Palette = {
  /** Top colour of the page wash; solid fallback wherever a gradient can't go. */
  bg: string;
  panel: string;
  ink: string;
  muted: string;
  primary: string;
  primaryPressed: string;
  primarySoft: string;
  /** Brighter accent for decoration only (never text): the raised tab button, rings. */
  primaryBright: string;
  /** Accent used as text on light surfaces (passes 4.5:1). */
  primaryInk: string;
  /** Text and icons on a primary-filled surface (and on a hue's ink fill). */
  onPrimary: string;
  splashBg: string;
  border: string;
  danger: string;
  dangerSoft: string;
  amber: string;
  amberSoft: string;
  mint: string;
  greySoft: string;
};

type HueSet = Record<"teal" | "sky" | "lavender" | "peach" | "mint" | "amber" | "rose", { ink: string; soft: string }>;

/** Calm multi-hue set for small components on light themes. Each ink passes 4.5:1 on its soft tile. */
const LIGHT_HUES: HueSet = {
  teal: { ink: "#0E7C74", soft: "#DDF3EF" },
  sky: { ink: "#1F6FB2", soft: "#E2EFFB" },
  lavender: { ink: "#6A4FB8", soft: "#EEE9FB" },
  peach: { ink: "#B4502A", soft: "#FDEBE2" },
  mint: { ink: "#2E7D4F", soft: "#E3F5EA" },
  amber: { ink: "#946200", soft: "#FCF1D6" },
  rose: { ink: "#B23A5B", soft: "#FBE7EE" },
};

/** The same hues for the dark theme: pastel ink on a deep tint (ink also fills, with dark text). */
const DARK_HUES: HueSet = {
  teal: { ink: "#7FD8CC", soft: "#1F3A3C" },
  sky: { ink: "#8CC4F5", soft: "#1F3047" },
  lavender: { ink: "#C2B1F5", soft: "#2F2A4A" },
  peach: { ink: "#F5B394", soft: "#45302A" },
  mint: { ink: "#8FDCAE", soft: "#1F3B2D" },
  amber: { ink: "#F5CF6B", soft: "#3D3523" },
  rose: { ink: "#F5A3BD", soft: "#45293A" },
};

export type ThemeKey =
  | "docbook-teal"
  | "minimal-white"
  | "pastel-peach"
  | "sleek-charcoal"
  | "calm-blue"
  | "soft-green"
  | "neutral-beige";

export type ThemeDef = {
  key: ThemeKey;
  name: string;
  dark: boolean;
  colors: Palette;
  /** Four stops of the page wash, top left to bottom right. */
  wash: [string, string, string, string];
  /** "r, g, b" of the soft shadows. */
  shade: string;
  hues: HueSet;
};

const light = (p: Omit<Palette, "danger" | "dangerSoft" | "amber" | "amberSoft" | "onPrimary"> & Partial<Palette>): Palette => ({
  danger: "#b42318",
  dangerSoft: "#fdecea",
  amber: "#92400e",
  amberSoft: "#fef3c7",
  onPrimary: "#ffffff",
  ...p,
});

/** Theme ids are the web's (apps/web/src/lib/color-themes.ts), and the colours match its tokens. */
export const THEMES: ThemeDef[] = [
  {
    key: "docbook-teal",
    name: "DoctorX teal",
    dark: false,
    colors: light({
      bg: "#e2f4f0",
      panel: "#ffffff",
      ink: "#17333a",
      muted: "#526a6e",
      primary: "#0e8077",
      primaryPressed: "#0b6a63",
      primarySoft: "#e0f4f1",
      primaryBright: "#14a3a0",
      primaryInk: "#0a5550",
      splashBg: "#e8f5f1",
      border: "#e1ebe8",
      mint: "#ecf7f3",
      greySoft: "#f0f4f3",
    }),
    wash: ["#e2f4f0", "#f2f8f7", "#f9f6f2", "#fceee6"],
    shade: "20, 70, 66",
    hues: LIGHT_HUES,
  },
  {
    key: "minimal-white",
    name: "Minimal white",
    dark: false,
    colors: light({
      bg: "#f6f7fa",
      panel: "#ffffff",
      ink: "#1b2433",
      muted: "#556070",
      primary: "#3a68cf",
      primaryPressed: "#2f58b5",
      primarySoft: "#e7eefb",
      primaryBright: "#5b8def",
      primaryInk: "#24479a",
      splashBg: "#f6f7fa",
      border: "#e6e9f0",
      mint: "#eef3fd",
      greySoft: "#f2f4f8",
    }),
    wash: ["#ffffff", "#f8f9fb", "#f6f7fa", "#eef2f8"],
    shade: "40, 52, 80",
    hues: LIGHT_HUES,
  },
  {
    key: "pastel-peach",
    name: "Pastel peach",
    dark: false,
    colors: light({
      bg: "#fff6f1",
      panel: "#ffffff",
      ink: "#2b1d1c",
      muted: "#6b5552",
      primary: "#bc4a42",
      primaryPressed: "#a23d36",
      primarySoft: "#fde7e3",
      primaryBright: "#f07a72",
      primaryInk: "#8e332c",
      splashBg: "#fff6f1",
      border: "#f5e1dc",
      mint: "#fdeeea",
      greySoft: "#fbf1ee",
    }),
    wash: ["#fff6f1", "#fef2ed", "#feefea", "#fceae8"],
    shade: "120, 60, 50",
    hues: LIGHT_HUES,
  },
  {
    key: "sleek-charcoal",
    name: "Sleek charcoal",
    dark: true,
    colors: {
      bg: "#1b1f2a",
      panel: "#252a39",
      ink: "#eef0f5",
      muted: "#a9b0c2",
      primary: "#f5c542",
      primaryPressed: "#e6b42e",
      primarySoft: "#3b3826",
      primaryBright: "#f8d368",
      primaryInk: "#f8d872",
      onPrimary: "#1f2230",
      splashBg: "#1b1f2a",
      border: "#3a4155",
      danger: "#ff8f87",
      dangerSoft: "#4a2a2c",
      amber: "#f5cf6b",
      amberSoft: "#3d3523",
      mint: "#26303f",
      greySoft: "#323a4e",
    },
    wash: ["#282d3c", "#232736", "#1e2230", "#171a24"],
    shade: "0, 0, 0",
    hues: DARK_HUES,
  },
  {
    key: "calm-blue",
    name: "Calm blue",
    dark: false,
    colors: light({
      bg: "#e6ebfc",
      panel: "#ffffff",
      ink: "#1e2747",
      muted: "#535c7a",
      primary: "#4263c9",
      primaryPressed: "#3653b0",
      primarySoft: "#e6ebfb",
      primaryBright: "#5b7fe0",
      primaryInk: "#2e4799",
      splashBg: "#e6ebfc",
      border: "#dfe3f5",
      mint: "#eef1fc",
      greySoft: "#eff1fa",
    }),
    wash: ["#e6ebfc", "#eaedfb", "#edeffb", "#f2ecfa"],
    shade: "40, 50, 120",
    hues: LIGHT_HUES,
  },
  {
    key: "soft-green",
    name: "Soft green",
    dark: false,
    colors: light({
      bg: "#e6f1ea",
      panel: "#ffffff",
      ink: "#1b2a24",
      muted: "#52635b",
      primary: "#3d7a64",
      primaryPressed: "#326753",
      primarySoft: "#e3f1ea",
      primaryBright: "#6aa58f",
      primaryInk: "#2a5c49",
      splashBg: "#e6f1ea",
      border: "#dde8e1",
      mint: "#ebf4ee",
      greySoft: "#eef3ef",
    }),
    wash: ["#e6f1ea", "#eaf3ec", "#eef5ef", "#f4f5ec"],
    shade: "30, 70, 50",
    hues: LIGHT_HUES,
  },
  {
    key: "neutral-beige",
    name: "Neutral beige",
    dark: false,
    colors: light({
      bg: "#fbf5ec",
      panel: "#fffdf9",
      ink: "#2b2119",
      muted: "#66584b",
      primary: "#8c6241",
      primaryPressed: "#775236",
      primarySoft: "#f4eadf",
      primaryBright: "#b98a64",
      primaryInk: "#6b4a30",
      splashBg: "#fbf5ec",
      border: "#eadfd1",
      mint: "#f6eee4",
      greySoft: "#f6efe6",
    }),
    wash: ["#fbf5ec", "#faf2e8", "#f8efe4", "#f4e8db"],
    shade: "90, 60, 30",
    hues: LIGHT_HUES,
  },
];

export const DEFAULT_THEME: ThemeKey = "docbook-teal";

export function isThemeKey(v: unknown): v is ThemeKey {
  return typeof v === "string" && THEMES.some((t) => t.key === v);
}

export function themeDef(key: ThemeKey): ThemeDef {
  return THEMES.find((t) => t.key === key) ?? THEMES[0]!;
}

/** The live tokens of the active theme (updated in place by `applyTheme`). */
export const colors: Palette = { ...THEMES[0]!.colors };

/**
 * The calm page background (soft mint to peach in the default theme).
 * `backgroundImage` is drawn natively (New Architecture) and on the web;
 * `backgroundColor` is the fallback.
 */
export const wash = {
  backgroundColor: colors.bg,
  backgroundImage: "",
};

/** Soft, diffuse card shadows (boxShadow works on native and web). */
export const shadow = {
  card: { boxShadow: "" },
  raised: { boxShadow: "" },
  /** Lighter lift for full-width pill buttons. */
  button: { boxShadow: "" },
  bar: { boxShadow: "" },
};

/**
 * Small-component colours (icon tiles, chips, stat icons), the same seven
 * hues as the web (`--hue-*`), toned per theme. Each pair passes 4.5:1 as ink
 * on its soft tile. Surfaces, text and buttons use the tokens above.
 */
export const hues: HueSet = {
  teal: { ...LIGHT_HUES.teal },
  sky: { ...LIGHT_HUES.sky },
  lavender: { ...LIGHT_HUES.lavender },
  peach: { ...LIGHT_HUES.peach },
  mint: { ...LIGHT_HUES.mint },
  amber: { ...LIGHT_HUES.amber },
  rose: { ...LIGHT_HUES.rose },
};

let active: ThemeKey = DEFAULT_THEME;
const listeners = new Set<() => void>();

export function activeTheme(): ThemeDef {
  return themeDef(active);
}

/** Runs after every theme switch, before the app re-renders (module-level styles rebuild here). */
export function onThemeChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Copies a theme's values into the live token objects. */
export function applyTheme(key: ThemeKey) {
  const t = themeDef(key);
  active = t.key;
  Object.assign(colors, t.colors);
  wash.backgroundColor = t.colors.bg;
  wash.backgroundImage = `linear-gradient(165deg, ${t.wash[0]} 0%, ${t.wash[1]} 42%, ${t.wash[2]} 78%, ${t.wash[3]} 100%)`;
  const a = t.dark ? [0.35, 0.3, 0.3] : [0.07, 0.28, 0.08];
  shadow.card.boxShadow = `0px 6px 20px rgba(${t.shade}, ${a[0]})`;
  shadow.raised.boxShadow = t.dark
    ? `0px 8px 22px rgba(0, 0, 0, ${a[1]})`
    : `0px 8px 22px ${hexA(t.colors.primary, a[1]!)}`;
  shadow.button.boxShadow = t.dark ? "0px 4px 12px rgba(0, 0, 0, 0.25)" : `0px 4px 12px ${hexA(t.colors.primary, 0.16)}`;
  shadow.bar.boxShadow = `0px -4px 20px rgba(${t.shade}, ${a[2]})`;
  for (const k of Object.keys(hues) as (keyof HueSet)[]) Object.assign(hues[k], t.hues[k]);
  listeners.forEach((fn) => fn());
}

function hexA(hex: string, alpha: number) {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const STORE_KEY = "docbook.colorTheme";

/** The saved choice, read synchronously so the first frame is already themed. */
export function readSavedTheme(): ThemeKey {
  try {
    const v =
      Platform.OS === "web" ? globalThis.localStorage?.getItem(STORE_KEY) : SecureStore.getItem(STORE_KEY);
    return isThemeKey(v) ? v : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export async function saveTheme(key: ThemeKey): Promise<void> {
  try {
    if (Platform.OS === "web") globalThis.localStorage?.setItem(STORE_KEY, key);
    else await SecureStore.setItemAsync(STORE_KEY, key);
  } catch {
    /* the choice still applies until the app closes */
  }
}

applyTheme(readSavedTheme());

/** 4-point spacing scale. `screen` is the page edge. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  screen: 20,
};

/** Corner radii: controls < cards < sheets. */
export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 24,
  pill: 999,
};

/** Type scale (iOS text styles). Weights stay between 400 and 600. */
export const type = {
  largeTitle: { fontSize: 30, lineHeight: 36, fontWeight: "600" as const },
  title: { fontSize: 22, lineHeight: 28, fontWeight: "600" as const },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: "600" as const },
  body: { fontSize: 16, lineHeight: 22, fontWeight: "400" as const },
  subhead: { fontSize: 15, lineHeight: 20, fontWeight: "400" as const },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: "400" as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "500" as const },
};

export type Hue = keyof HueSet;
export const HUE_ORDER: Hue[] = ["teal", "sky", "lavender", "peach", "mint", "amber", "rose"];

export function hueAt(i: number): Hue {
  return HUE_ORDER[((i % HUE_ORDER.length) + HUE_ORDER.length) % HUE_ORDER.length]!;
}

/** A stable hue for a key (an icon name or a label), as on the web. */
export function hueFor(key: string): Hue {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return hueAt(Math.abs(h));
}
