import type { PrismaClient } from "@docbook/database";

export type JoinAudience = "doctor" | "clinic";
export type JoinTheme = "teal" | "blue" | "lavender" | "peach";
export type JoinVisual = "preview" | "art" | "motion" | "none";

/** What the admin set for a join page hero; null means use the built-in copy. */
export type JoinPageOptions = {
  theme: JoinTheme | null;
  visual: JoinVisual | null;
  eyebrow: string | null;
  /** Headline with the coloured words wrapped in *stars*. */
  headline: string | null;
  support: string | null;
  chips: string[] | null;
  stats: Array<{ value: string; label: string }> | null;
  signupTitle: string | null;
  signupNote: string | null;
};

const THEMES = new Set(["teal", "blue", "lavender", "peach"]);
const VISUALS = new Set(["preview", "art", "motion", "none"]);

const lines = (v: string | null) =>
  v == null ? null : v.split("\n").map((l) => l.trim()).filter(Boolean);

/** Parse one admin headline: "Fill your calendar, *not your phone line*." → parts with the coloured one flagged. */
export function splitJoinHeadline(text: string): Array<{ text: string; accent: boolean }> {
  return text
    .split("*")
    .map((t, i) => ({ text: t, accent: i % 2 === 1 }))
    .filter((p) => p.text.length > 0);
}

/** Read the CMS → Join pages settings for one audience. */
export async function getJoinPageOptions(db: PrismaClient, audience: JoinAudience): Promise<JoinPageOptions> {
  const prefix = `join.${audience}_`;
  const rows = await db.systemSetting.findMany({ where: { key: { startsWith: prefix } }, select: { key: true, value: true } });
  const get = (f: string) => {
    const v = rows.find((r) => r.key === prefix + f)?.value?.trim();
    return v ? v : null;
  };
  const theme = get("theme");
  const visual = get("visual");
  const stats = lines(get("stats"))
    ?.map((l) => l.split("|").map((x) => x.trim()))
    .filter((p): p is [string, string] => p.length === 2 && !!p[0] && !!p[1])
    .slice(0, 3)
    .map(([value, label]) => ({ value, label }));
  return {
    theme: theme && THEMES.has(theme) ? (theme as JoinTheme) : null,
    visual: visual && VISUALS.has(visual) ? (visual as JoinVisual) : null,
    eyebrow: get("eyebrow"),
    headline: get("headline"),
    support: get("support"),
    chips: lines(get("chips"))?.slice(0, 5) ?? null,
    stats: stats?.length ? stats : null,
    signupTitle: get("signup_title"),
    signupNote: get("signup_note"),
  };
}
