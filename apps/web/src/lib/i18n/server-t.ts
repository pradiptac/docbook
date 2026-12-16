import { t as translate, type MessageKey } from "@docbook/i18n";
import { getRequestLocale } from "./get-locale";

export async function getTranslator() {
  const locale = await getRequestLocale();
  return {
    locale,
    t: (key: MessageKey, params?: Record<string, string | number>) =>
      translate(locale, key, params),
  };
}
