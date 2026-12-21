/**
 * Docbook mobile design tokens. The palette matches the web front page
 * (apps/web globals.css, `.cms-page`): one teal accent on calm, slightly
 * green-tinted neutrals. Keep new colours here, never inline.
 */
export const colors = {
  bg: "#f3f9f7",
  panel: "#ffffff",
  ink: "#0f2a28",
  muted: "#4b6461",
  primary: "#0e7c74",
  primaryPressed: "#0a655e",
  primarySoft: "#dcf1ec",
  /** Accent used as text on light surfaces (passes 4.5:1). */
  primaryInk: "#0b4f4a",
  /** Text and icons on a primary-filled surface. */
  onPrimary: "#ffffff",
  splashBg: "#e8f5f1",
  border: "#d7e5e0",
  danger: "#b42318",
  dangerSoft: "#fdecea",
  amber: "#92400e",
  amberSoft: "#fef3c7",
  mint: "#ecf7f3",
  greySoft: "#eef2f1",
};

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
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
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

/**
 * Small-component colours (icon tiles, chips, stat icons), the same seven
 * hues as the web (`--hue-*`). Each pair passes 4.5:1 as ink on its soft tile.
 * Surfaces, text and buttons stay on the neutrals and the teal accent above.
 */
export const hues = {
  teal: { ink: "#0E7C74", soft: "#DDF3EF" },
  sky: { ink: "#1F6FB2", soft: "#E2EFFB" },
  lavender: { ink: "#6A4FB8", soft: "#EEE9FB" },
  peach: { ink: "#B4502A", soft: "#FDEBE2" },
  mint: { ink: "#2E7D4F", soft: "#E3F5EA" },
  amber: { ink: "#946200", soft: "#FCF1D6" },
  rose: { ink: "#B23A5B", soft: "#FBE7EE" },
} as const;

export type Hue = keyof typeof hues;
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
