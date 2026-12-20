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
