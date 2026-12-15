/** Supported UI locales for Docbook India. */
export const LOCALES = [
  "en",
  "hi",
  "bn",
  "ta",
  "te",
  "mr",
  "gu",
  "kn",
  "ml",
  "pa",
] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

export const LOCALE_COOKIE = "DOCBOOK_LOCALE";

export const LOCALE_LABELS: Record<
  Locale,
  { native: string; english: string; bcp47: string }
> = {
  en: { native: "English", english: "English", bcp47: "en-IN" },
  hi: { native: "हिन्दी", english: "Hindi", bcp47: "hi-IN" },
  bn: { native: "বাংলা", english: "Bengali", bcp47: "bn-IN" },
  ta: { native: "தமிழ்", english: "Tamil", bcp47: "ta-IN" },
  te: { native: "తెలుగు", english: "Telugu", bcp47: "te-IN" },
  mr: { native: "मराठी", english: "Marathi", bcp47: "mr-IN" },
  gu: { native: "ગુજરાતી", english: "Gujarati", bcp47: "gu-IN" },
  kn: { native: "ಕನ್ನಡ", english: "Kannada", bcp47: "kn-IN" },
  ml: { native: "മലയാളം", english: "Malayalam", bcp47: "ml-IN" },
  pa: { native: "ਪੰਜਾਬੀ", english: "Punjabi", bcp47: "pa-IN" },
};

export function isLocale(value: unknown): value is Locale {
  return (
    typeof value === "string" && (LOCALES as readonly string[]).includes(value)
  );
}

export function resolveLocale(value: unknown): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}
