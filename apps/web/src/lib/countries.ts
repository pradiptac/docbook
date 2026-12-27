import { LOCALE_LABELS, type Locale } from "@docbook/i18n";

/** Codes Intl can name that are not countries: groupings, test and reserved codes. */
const NOT_COUNTRIES = new Set(["AC", "CP", "CQ", "DG", "EA", "EU", "EZ", "IC", "QO", "TA", "UN", "XA", "XB", "ZZ"]);

/**
 * Every country and territory Intl knows, named in the person's language.
 * Use it on the server: browsers may name a few differently.
 */
export function countryOptions(locale: Locale): { code: string; name: string }[] {
  const names = new Intl.DisplayNames([LOCALE_LABELS[locale].bcp47], { type: "region", fallback: "none" });
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const out: { code: string; name: string }[] = [];
  for (const a of letters) {
    for (const b of letters) {
      const code = a + b;
      if (NOT_COUNTRIES.has(code)) continue;
      // Old codes (SU, DD, ...) turn into their successor here.
      if (new Intl.Locale(`und-${code}`).region !== code) continue;
      const name = names.of(code);
      if (name) out.push({ code, name });
    }
  }
  return out.sort((x, y) => x.name.localeCompare(y.name, LOCALE_LABELS[locale].bcp47));
}

export function countryName(code: string | null, locale: Locale): string | null {
  if (!code) return null;
  return new Intl.DisplayNames([LOCALE_LABELS[locale].bcp47], { type: "region" }).of(code) ?? code;
}
