"use client";

import type { MessageKey } from "@docbook/i18n";
import { useT } from "./locale-provider";

/** Locale string from LocaleProvider, without reading the request cookie. */
export function Translated({
  id,
  params,
}: {
  id: MessageKey;
  params?: Record<string, string | number>;
}) {
  const t = useT();
  return t(id, params);
}
