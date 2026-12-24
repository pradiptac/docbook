import { isLocale } from "@docbook/i18n";
import { getRequestLocale } from "@/lib/i18n/get-locale";

/** Language for patient "how to take" lines: ?rxlang=, else the site language. */
export async function patientRxLocale(
  rxlang: string | string[] | undefined,
): Promise<string> {
  const v = Array.isArray(rxlang) ? rxlang[0] : rxlang;
  if (v && isLocale(v)) return v;
  return getRequestLocale();
}
