import type { Locale, MessageKey } from "@docbook/i18n";

/** Text in up to 10 languages; missing languages fall back to English, then to a built-in default. */
export type LocalizedText = Partial<Record<Locale, string>>;

export type CmsImageValue = {
  url: string;
  alt: string;
  width: number;
  height: number;
  /** Focal point in % (0–100) used for object-position when cropped by layout. */
  focalX?: number;
  focalY?: number;
};

export type CmsLinkValue = {
  label: LocalizedText;
  href: string;
};

export type FieldValue =
  | string
  | number
  | boolean
  | LocalizedText
  | CmsImageValue
  | CmsLinkValue
  | null
  | Array<Record<string, unknown>>;

type FieldBase = {
  key: string;
  label: string;
  help?: string;
};

export type FieldDef =
  | (FieldBase & {
      kind: "text" | "textarea";
      localized?: boolean;
      max?: number;
      placeholder?: string;
      /** Shown (translated) on the site when the field is left empty. */
      fallbackKey?: MessageKey;
    })
  | (FieldBase & { kind: "richtext"; localized?: boolean })
  | (FieldBase & {
      kind: "select";
      options: Array<{ value: string; label: string }>;
      default: string;
    })
  | (FieldBase & { kind: "toggle"; default: boolean })
  | (FieldBase & {
      kind: "number";
      min: number;
      max: number;
      step?: number;
      default: number;
    })
  | (FieldBase & { kind: "image"; aspect?: number | null })
  | (FieldBase & { kind: "link"; fallbackKey?: MessageKey })
  | (FieldBase & { kind: "url"; placeholder?: string })
  | (FieldBase & {
      kind: "list";
      itemLabel: string;
      /** Field used as the item's title in the editor list. */
      titleKey: string;
      fields: FieldDef[];
      max: number;
      min?: number;
      /** Items of a new section, and of a saved one from before this field. An emptied list stays empty. */
      starter?: Array<Record<string, string>>;
    })
  | (FieldBase & {
      /** Pick from live data (specialities, cities, doctors …). */
      kind: "data";
      source: "speciality" | "city" | "doctor" | "clinic";
      multiple?: boolean;
    });

export type SectionGroup =
  | "hero"
  | "data"
  | "persuasion"
  | "content"
  | "action"
  | "profile";

export type Background =
  | "page"
  | "white"
  | "mint"
  | "sky"
  | "warm"
  | "brand"
  | "dark"
  | "gradient";

export type SectionDesign = {
  background: Background;
  spacing: "compact" | "normal" | "spacious";
  align: "left" | "center";
  animation: "none" | "fade" | "stagger" | "parallax";
  width: "narrow" | "normal" | "wide";
};

export type SectionVisibility = {
  device: "all" | "desktop" | "mobile";
  audience: "all" | "guests" | "signedIn";
  /** ISO date-time; section shows only from/until these moments. */
  startAt: string | null;
  endAt: string | null;
};

export type Section = {
  id: string;
  type: string;
  hidden: boolean;
  /** Optional in-page anchor (#about). */
  anchor: string;
  /** Admin-only label shown in the builder list. */
  note: string;
  props: Record<string, FieldValue>;
  design: SectionDesign;
  visibility: SectionVisibility;
  /** When set, this section is an instance of a shared (global) section. */
  sharedId?: string | null;
};

export type PageTheme = {
  /** Base canvas colour family. */
  canvas: "calm" | "white" | "warm";
  /** Accent used for buttons, links and highlights. */
  accent: "teal" | "blue" | "violet" | "green";
  radius: "soft" | "round" | "sharp";
};

export type PageExperiment = {
  enabled: boolean;
  /** 0–100: share of visitors who see variant B. */
  split: number;
  variantB: Section[];
  startedAt: string | null;
};

export type PageSeo = {
  /** Ask search engines not to list this page. */
  noindex: boolean;
  /** Canonical path or URL when this page duplicates another. */
  canonical: string;
};

export type PageDoc = {
  version: 2;
  theme: PageTheme;
  seo?: PageSeo;
  sections: Section[];
  experiment?: PageExperiment | null;
};

export type SectionDef = {
  type: string;
  name: string;
  description: string;
  group: SectionGroup;
  /** lucide icon name for the builder. */
  icon: string;
  fields: FieldDef[];
  /** Which page kinds may use it (default: all except profile-only). */
  pageKinds?: Array<"home" | "general" | "landing" | "doctor" | "clinic">;
  designDefaults?: Partial<SectionDesign>;
  /** Only one per page (e.g. hero). */
  single?: boolean;
  /** Ready-made content for a newly added section (merged over field defaults). */
  starter?: () => Record<string, FieldValue>;
};
