"use client";

import { LOCALE_LABELS, LOCALES } from "@docbook/i18n";
import { useLocale } from "./locale-provider";

export function LanguageSwitcher({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { locale, setLocale, pending, t } = useLocale();

  return (
    <label
      className={`flex items-center gap-1.5 text-sm ${
        compact ? "" : "text-muted-foreground"
      }`}
    >
      {!compact ? (
        <span className="sr-only sm:not-sr-only sm:inline">
          {t("common.language")}
        </span>
      ) : null}
      <select
        className="uv-field h-10 min-h-10 max-w-[9.5rem] touch-manipulation py-1 text-sm max-md:min-h-11"
        value={locale}
        disabled={pending}
        aria-label={t("common.language")}
        onChange={(e) => setLocale(e.target.value as typeof locale)}
      >
        {LOCALES.map((code) => (
          <option key={code} value={code}>
            {LOCALE_LABELS[code].native}
          </option>
        ))}
      </select>
    </label>
  );
}
