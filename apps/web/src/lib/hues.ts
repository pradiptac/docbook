/**
 * Calm multi-hue palette for small components (badges, chips, icon tiles,
 * tags). Class strings are literal so Tailwind keeps them.
 */
export const HUES = ["teal", "sky", "lavender", "peach", "mint", "amber", "rose"] as const;
export type Hue = (typeof HUES)[number];

/** Soft tile: tinted background, matching ink. */
export const HUE_TILE: Record<Hue, string> = {
  teal: "bg-hue-teal-soft text-hue-teal",
  sky: "bg-hue-sky-soft text-hue-sky",
  lavender: "bg-hue-lavender-soft text-hue-lavender",
  peach: "bg-hue-peach-soft text-hue-peach",
  mint: "bg-hue-mint-soft text-hue-mint",
  amber: "bg-hue-amber-soft text-hue-amber",
  rose: "bg-hue-rose-soft text-hue-rose",
};

/** Ink only, for icons that sit on the page background. */
export const HUE_INK: Record<Hue, string> = {
  teal: "text-hue-teal",
  sky: "text-hue-sky",
  lavender: "text-hue-lavender",
  peach: "text-hue-peach",
  mint: "text-hue-mint",
  amber: "text-hue-amber",
  rose: "text-hue-rose",
};

/** A stable hue for the i-th item in a list. */
export function hueAt(i: number): Hue {
  return HUES[((i % HUES.length) + HUES.length) % HUES.length]!;
}

/** A stable hue for a string (a category, a speciality, a tag). */
export function hueFor(key: string): Hue {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return hueAt(Math.abs(h));
}

/** Solid fill, for small bars and dots. */
export const HUE_BAR: Record<Hue, string> = {
  teal: "bg-hue-teal",
  sky: "bg-hue-sky",
  lavender: "bg-hue-lavender",
  peach: "bg-hue-peach",
  mint: "bg-hue-mint",
  amber: "bg-hue-amber",
  rose: "bg-hue-rose",
};
