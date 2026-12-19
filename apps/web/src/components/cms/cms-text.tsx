"use client";

import type { LocalizedText } from "@docbook/business-logic/page-builder";
import type { ReactNode } from "react";
import type { MessageKey } from "@docbook/i18n";
import { useLocale } from "@/components/i18n/locale-provider";

/** Picks the visitor's language, then English, then the built-in translation. */
export function useCmsText() {
  const { locale, t } = useLocale();
  return (value: unknown, fallbackKey?: MessageKey, brand?: string): string => {
    const v = (value && typeof value === "object" ? value : {}) as LocalizedText;
    const own = (v[locale] ?? "").trim() || (v.en ?? "").trim();
    if (own) return own;
    return fallbackKey ? t(fallbackKey, { brand: brand || "Docbook" }) : "";
  };
}

/**
 * Localized CMS text. With `emphasis`, words wrapped in *stars* (or the
 * translation files' **double stars**) are bold.
 */
export function CmsText({
  value,
  fallbackKey,
  brand,
  emphasis,
  strongClassName = "font-semibold",
}: {
  value: unknown;
  fallbackKey?: MessageKey;
  brand?: string;
  emphasis?: boolean;
  strongClassName?: string;
}) {
  const pick = useCmsText();
  const text = pick(value, fallbackKey, brand);
  if (!emphasis) return text;
  const parts = text.replace(/\*\*/g, "*").split("*");
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className={strongClassName}>
        {part}
      </strong>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

/** Localized HTML (admin-authored rich text). */
export function CmsHtml({ value, className }: { value: unknown; className?: string }) {
  const pick = useCmsText();
  const html = pick(value);
  if (!html.trim()) return null;
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Localized text with one item per line, shown as a check list. */
export function CmsLines({
  value,
  className,
  itemClassName,
  icon,
}: {
  value: unknown;
  className?: string;
  itemClassName?: string;
  icon?: ReactNode;
}) {
  const pick = useCmsText();
  const lines = pick(value)
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return null;
  return (
    <ul className={className}>
      {lines.map((line, i) => (
        <li key={i} className={itemClassName}>
          {icon}
          <span>{line}</span>
        </li>
      ))}
    </ul>
  );
}
