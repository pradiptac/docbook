import { LOCALES, type Locale } from "@docbook/i18n";
import { getSectionDef } from "./registry";
import type {
  CmsImageValue,
  CmsLinkValue,
  FieldDef,
  FieldValue,
  LocalizedText,
  PageDoc,
  PageTheme,
  Section,
  SectionDesign,
  SectionVisibility,
} from "./types";

export const MAX_SECTIONS = 60;

export const DEFAULT_DESIGN: SectionDesign = {
  background: "page",
  spacing: "normal",
  align: "left",
  animation: "fade",
  width: "normal",
};

export const DEFAULT_VISIBILITY: SectionVisibility = {
  device: "all",
  audience: "all",
  startAt: null,
  endAt: null,
};

export const DEFAULT_THEME: PageTheme = {
  canvas: "calm",
  accent: "teal",
  radius: "round",
};

const BACKGROUNDS = ["page", "white", "mint", "sky", "warm", "brand", "dark", "gradient"] as const;

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function str(v: unknown, max = 5000): string {
  return typeof v === "string" ? v.slice(0, max) : "";
}

function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

export function newId(prefix = "s"): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${rand}`;
}

/** Only http(s), relative paths, anchors, mailto and tel — never javascript:. */
export function safeHref(v: unknown): string {
  const s = str(v, 500).trim();
  if (!s) return "";
  if (s.startsWith("/") && !s.startsWith("//")) return s;
  if (s.startsWith("#")) return s;
  if (/^(https?:|mailto:|tel:)/i.test(s)) return s;
  return "";
}

export function normalizeLocalized(v: unknown, max = 5000): LocalizedText {
  if (typeof v === "string") return v ? { en: v.slice(0, max) } : {};
  if (!isObj(v)) return {};
  const out: LocalizedText = {};
  for (const l of LOCALES) {
    const t = v[l];
    if (typeof t === "string" && t.length) out[l] = t.slice(0, max);
  }
  return out;
}

export function normalizeImage(v: unknown): CmsImageValue | null {
  if (!isObj(v)) return null;
  const url = str(v.url, 500);
  // Images must come from our own CMS store (or another same-origin path).
  if (!url.startsWith("/")) return null;
  const clamp = (n: unknown) =>
    typeof n === "number" && Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 50;
  return {
    url,
    alt: str(v.alt, 200),
    width: typeof v.width === "number" ? Math.max(0, Math.round(v.width)) : 0,
    height: typeof v.height === "number" ? Math.max(0, Math.round(v.height)) : 0,
    focalX: clamp(v.focalX),
    focalY: clamp(v.focalY),
  };
}

export function normalizeLink(v: unknown): CmsLinkValue | null {
  if (!isObj(v)) return null;
  const href = safeHref(v.href);
  const label = normalizeLocalized(v.label, 60);
  if (!href && Object.keys(label).length === 0) return null;
  return { href, label };
}

export function fieldDefault(f: FieldDef): FieldValue {
  switch (f.kind) {
    case "text":
    case "textarea":
    case "richtext":
      return "localized" in f && f.localized ? {} : "";
    case "select":
      return f.default;
    case "toggle":
      return f.default;
    case "number":
      return f.default;
    case "image":
    case "link":
      return null;
    case "url":
      return "";
    case "list":
      return f.starter ? normalizeField(f, f.starter) : [];
    case "data":
      return f.multiple ? ([] as unknown as FieldValue) : "";
  }
}

export function normalizeField(f: FieldDef, v: unknown): FieldValue {
  switch (f.kind) {
    case "text":
    case "textarea":
      return f.localized ? normalizeLocalized(v, f.max ?? 2000) : str(v, f.max ?? 2000);
    case "richtext":
      return f.localized ? normalizeLocalized(v, 60000) : str(v, 60000);
    case "select":
      return oneOf(v, f.options.map((o) => o.value), f.default);
    case "toggle":
      return typeof v === "boolean" ? v : f.default;
    case "number": {
      const n = typeof v === "number" ? v : Number(v);
      return Number.isFinite(n) ? Math.max(f.min, Math.min(f.max, n)) : f.default;
    }
    case "image":
      return normalizeImage(v);
    case "link":
      return normalizeLink(v);
    case "url":
      return safeHref(v);
    case "list": {
      if (v === undefined && f.starter) return fieldDefault(f);
      if (!Array.isArray(v)) return [];
      return v.slice(0, f.max).filter(isObj).map((item) => {
        const out: Record<string, unknown> = { _id: str(item._id, 40) || newId("i") };
        for (const sub of f.fields) out[sub.key] = normalizeField(sub, item[sub.key]);
        return out;
      });
    }
    case "data":
      if (f.multiple) {
        return (Array.isArray(v) ? v : [])
          .filter((x): x is string => typeof x === "string")
          .slice(0, 50)
          .map((x) => x.slice(0, 120)) as unknown as FieldValue;
      }
      return str(v, 120);
  }
}

export function normalizeDesign(v: unknown, defaults?: Partial<SectionDesign>): SectionDesign {
  const d = { ...DEFAULT_DESIGN, ...defaults };
  const o = isObj(v) ? v : {};
  return {
    background: oneOf(o.background, BACKGROUNDS, d.background),
    spacing: oneOf(o.spacing, ["compact", "normal", "spacious"] as const, d.spacing),
    align: oneOf(o.align, ["left", "center"] as const, d.align),
    animation: oneOf(o.animation, ["none", "fade", "stagger", "parallax"] as const, d.animation),
    width: oneOf(o.width, ["narrow", "normal", "wide"] as const, d.width),
  };
}

function isoOrNull(v: unknown): string | null {
  if (typeof v !== "string" || !v) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

export function normalizeVisibility(v: unknown): SectionVisibility {
  const o = isObj(v) ? v : {};
  return {
    device: oneOf(o.device, ["all", "desktop", "mobile"] as const, "all"),
    audience: oneOf(o.audience, ["all", "guests", "signedIn"] as const, "all"),
    startAt: isoOrNull(o.startAt),
    endAt: isoOrNull(o.endAt),
  };
}

/** Normalises one section; unknown section types are dropped (returns null). */
export function normalizeSection(v: unknown): Section | null {
  if (!isObj(v)) return null;
  const type = str(v.type, 40);
  const def = getSectionDef(type);
  if (!def) return null;
  const rawProps = isObj(v.props) ? v.props : {};
  const props: Record<string, FieldValue> = {};
  for (const f of def.fields) props[f.key] = normalizeField(f, rawProps[f.key]);
  return {
    id: str(v.id, 40) || newId(),
    type,
    hidden: v.hidden === true,
    anchor: str(v.anchor, 40).toLowerCase().replace(/[^a-z0-9-]/g, ""),
    note: str(v.note, 80),
    props,
    design: normalizeDesign(v.design, def.designDefaults),
    visibility: normalizeVisibility(v.visibility),
    sharedId: typeof v.sharedId === "string" && v.sharedId ? v.sharedId.slice(0, 40) : null,
  };
}

export function normalizeSections(v: unknown): Section[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const out: Section[] = [];
  for (const raw of v.slice(0, MAX_SECTIONS)) {
    const s = normalizeSection(raw);
    if (!s) continue;
    if (seen.has(s.id)) s.id = newId();
    seen.add(s.id);
    out.push(s);
  }
  return out;
}

export function normalizeDoc(v: unknown): PageDoc {
  const o = isObj(v) ? v : {};
  const t = isObj(o.theme) ? o.theme : {};
  const exp = isObj(o.experiment) ? o.experiment : null;
  return {
    version: 2,
    theme: {
      canvas: oneOf(t.canvas, ["calm", "white", "warm"] as const, DEFAULT_THEME.canvas),
      accent: oneOf(t.accent, ["teal", "blue", "violet", "green"] as const, DEFAULT_THEME.accent),
      radius: oneOf(t.radius, ["soft", "round", "sharp"] as const, DEFAULT_THEME.radius),
    },
    seo: {
      noindex: isObj(o.seo) && o.seo.noindex === true,
      canonical: isObj(o.seo) ? safeHref(o.seo.canonical) : "",
    },
    sections: normalizeSections(o.sections),
    experiment: exp
      ? {
          enabled: exp.enabled === true,
          split: Math.max(0, Math.min(100, typeof exp.split === "number" ? Math.round(exp.split) : 50)),
          variantB: normalizeSections(exp.variantB),
          startedAt: isoOrNull(exp.startedAt),
        }
      : null,
  };
}

/** A fresh section of a type with default props and design. */
export function createSection(type: string): Section | null {
  const def = getSectionDef(type);
  if (!def) return null;
  const props: Record<string, FieldValue> = {};
  for (const f of def.fields) props[f.key] = fieldDefault(f);
  if (def.starter) {
    const start = def.starter();
    for (const f of def.fields) if (f.key in start) props[f.key] = normalizeField(f, start[f.key]);
  }
  return {
    id: newId(),
    type,
    hidden: false,
    anchor: "",
    note: "",
    props,
    design: normalizeDesign(undefined, def.designDefaults),
    visibility: { ...DEFAULT_VISIBILITY },
    sharedId: null,
  };
}

/** Text for one locale with English fallback; empty string when unset. */
export function pickText(v: FieldValue | undefined, locale: Locale): string {
  if (typeof v === "string") return v;
  if (!isObj(v)) return "";
  const l = v as LocalizedText;
  return (l[locale] ?? "").trim() || (l.en ?? "").trim();
}

/** Is the section scheduled/visible at `now` (device and audience checks happen in rendering). */
export function isSectionLive(s: Section, now = new Date()): boolean {
  if (s.hidden) return false;
  const t = now.getTime();
  if (s.visibility.startAt && Date.parse(s.visibility.startAt) > t) return false;
  if (s.visibility.endAt && Date.parse(s.visibility.endAt) <= t) return false;
  return true;
}

export type DocIssue = {
  sectionId: string | null;
  level: "error" | "warning";
  message: string;
};

/** Editorial checks shown in the builder before publishing. */
export function checkDoc(doc: PageDoc): DocIssue[] {
  const issues: DocIssue[] = [];
  const visible = doc.sections.filter((s) => !s.hidden);
  if (visible.length === 0) {
    issues.push({ sectionId: null, level: "error", message: "The page has no visible sections." });
  }
  const heroes = visible.filter((s) => s.type === "hero");
  if (heroes.length > 1) {
    issues.push({ sectionId: heroes[1]!.id, level: "warning", message: "More than one hero: only the first should be at the top." });
  }
  if (heroes[0] && visible[0]?.id !== heroes[0].id && visible[0]?.type !== "announcement") {
    issues.push({ sectionId: heroes[0].id, level: "warning", message: "The hero works best as the first section." });
  }
  const walkImages = (s: Section, value: unknown, path: string) => {
    if (isObj(value) && typeof value.url === "string" && "alt" in value) {
      if (!String(value.alt ?? "").trim()) {
        issues.push({ sectionId: s.id, level: "warning", message: `An image (${path}) has no description for screen readers.` });
      }
      return;
    }
    if (Array.isArray(value)) value.forEach((x, i) => walkImages(s, x, `${path} ${i + 1}`));
    else if (isObj(value)) for (const [k, x] of Object.entries(value)) if (k !== "_id") walkImages(s, x, k);
  };
  for (const s of visible) {
    walkImages(s, s.props, getSectionDef(s.type)?.name ?? s.type);
    const def = getSectionDef(s.type);
    for (const f of def?.fields ?? []) {
      if (f.kind === "list" && f.min && Array.isArray(s.props[f.key]) && (s.props[f.key] as unknown[]).length < f.min) {
        issues.push({ sectionId: s.id, level: "warning", message: `${def?.name}: add at least ${f.min} ${f.itemLabel.toLowerCase()}s.` });
      }
    }
    if (s.visibility.startAt && s.visibility.endAt && Date.parse(s.visibility.endAt) <= Date.parse(s.visibility.startAt)) {
      issues.push({ sectionId: s.id, level: "error", message: `${def?.name}: the end date is before the start date.` });
    }
  }
  const anchors = visible.map((s) => s.anchor).filter(Boolean);
  const dup = anchors.find((a, i) => anchors.indexOf(a) !== i);
  if (dup) issues.push({ sectionId: null, level: "warning", message: `Two sections use the anchor #${dup}.` });
  if (visible.length > 25) {
    issues.push({ sectionId: null, level: "warning", message: "Over 25 sections: long pages load slower and lose readers." });
  }
  return issues;
}
