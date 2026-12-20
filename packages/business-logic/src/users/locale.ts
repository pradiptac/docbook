import type { PrismaClient } from "@docbook/database";
import type { MeResponse } from "@docbook/shared-types";
import { resolveLocale, t, type Locale, type MessageKey } from "@docbook/i18n";
import { AuthorizationError } from "../authz/permissions";
import { getMePayload } from "./me";

export async function updatePreferredLocale(
  db: PrismaClient,
  userId: string,
  locale: string,
): Promise<MeResponse> {
  const user = await db.user.update({
    where: { id: userId },
    data: { preferredLocale: locale },
  });
  if (!user) {
    throw new AuthorizationError("USER_NOT_FOUND", "User not found.", 404);
  }
  const me = await getMePayload(db, userId);
  if (!me) {
    throw new AuthorizationError("USER_NOT_FOUND", "User not found.", 404);
  }
  return me;
}

/**
 * Language for text the server sends a user (push, inbox, email): their
 * saved preference, else English. Same source as WhatsApp templates.
 */
export function userLocale(preferredLocale: string | null | undefined): Locale {
  return resolveLocale(preferredLocale ?? null);
}

/** Translator for server-sent text in the user's language. */
export function serverTranslator(locale: Locale) {
  return (key: MessageKey, params?: Record<string, string | number>) => t(locale, key, params);
}
