"use client";

import { useEffect } from "react";
import { LOCALE_LABELS } from "@docbook/i18n";
import { useLocale } from "./locale-provider";

/** Keeps <html lang> in sync after cookie/locale resolution under Suspense. */
export function DocumentLang() {
  const { locale } = useLocale();

  useEffect(() => {
    document.documentElement.lang = LOCALE_LABELS[locale].bcp47;
  }, [locale]);

  return null;
}
