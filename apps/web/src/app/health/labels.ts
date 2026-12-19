import type { MessageKey } from "@docbook/i18n";

type Translate = (key: MessageKey, params?: Record<string, string | number>) => string;

const AGE_KEYS: Record<string, MessageKey> = {
  all: "articles.ageAll",
  children: "articles.ageChildren",
  teens: "articles.ageTeens",
  adults: "articles.ageAdults",
  seniors: "articles.ageSeniors",
  women: "articles.ageWomen",
};

/** Translated label for an article age group. */
export function ageGroupLabel(t: Translate, group: string): string {
  const key = AGE_KEYS[group];
  return key ? t(key) : group;
}
