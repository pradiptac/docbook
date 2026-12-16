import { cookies } from "next/headers";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  resolveLocale,
  type Locale,
} from "@docbook/i18n";
import { getCurrentUserContext } from "@/lib/session";

/** Resolve UI locale: cookie → signed-in preference → English. */
export async function getRequestLocale(): Promise<Locale> {
  const jar = await cookies();
  const fromCookie = jar.get(LOCALE_COOKIE)?.value;
  if (fromCookie) return resolveLocale(fromCookie);

  try {
    const ctx = await getCurrentUserContext();
    if (ctx?.me.user.preferredLocale) {
      return resolveLocale(ctx.me.user.preferredLocale);
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_LOCALE;
}
