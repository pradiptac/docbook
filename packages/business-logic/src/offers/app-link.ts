import type { PrismaClient } from "@docbook/database";
import { appLinkSmsSchema, toE164IndianMobile } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { getPlatformBranding } from "../settings/branding";
import { getSystemSetting } from "../settings/service";
import { takeRateLimitAsync } from "../security/rate-limit";
import { getSmsProvider, type SmsProvider } from "../notifications/sms-provider";

/** Per sender IP: a few tries an hour. Per phone: a couple a day. */
export const APP_LINK_LIMITS = {
  perIp: { limit: 5, windowMs: 3600_000 },
  perPhone: { limit: 2, windowMs: 86_400_000 },
} as const;

export type AppLinkSmsConfig = { enabled: boolean; templateId: string | null };

/** The form shows only with a DLT template id and an Android link to send. */
export async function getAppLinkSmsConfig(db: PrismaClient): Promise<AppLinkSmsConfig> {
  const [tpl, branding] = await Promise.all([getSystemSetting(db, "sms.app_link_template_id"), getPlatformBranding(db)]);
  const templateId = tpl.value?.trim() || null;
  const hasAndroid = Boolean(branding.playStoreUrl || branding.androidApkUrl);
  return { enabled: Boolean(templateId && hasAndroid), templateId };
}

/** The SMS text registered with DLT for `sms.app_link_template_id`. */
export function appLinkSmsBody(brand: string, link: string): string {
  return `Get the ${brand} app to book doctors and consult online: ${link}`;
}

/**
 * "Send me the app": text the stable Android download link to a phone.
 * Rate limited per IP and per number; uses the configured SMS provider
 * (the console provider in development, so nothing real is sent).
 */
export async function sendAppLinkSms(
  db: PrismaClient,
  input: { raw: unknown; ip: string; origin: string },
  provider: SmsProvider = getSmsProvider(),
) {
  const r = appLinkSmsSchema.safeParse(input.raw ?? {});
  if (!r.success) throw new AuthorizationError("VALIDATION_ERROR", r.error.issues[0]?.message ?? "Enter your mobile number.", 400);
  const config = await getAppLinkSmsConfig(db);
  if (!config.enabled || !config.templateId) throw new AuthorizationError("APP_SMS_OFF", "Texting the app link isn't available.", 404);
  const to = toE164IndianMobile(r.data.phone)!;
  const ipLimit = await takeRateLimitAsync(`app-sms:ip:${input.ip}`, APP_LINK_LIMITS.perIp.limit, APP_LINK_LIMITS.perIp.windowMs);
  if (!ipLimit.allowed) {
    throw Object.assign(new AuthorizationError("RATE_LIMITED", "Too many requests. Try again later.", 429), { retryAfterMs: ipLimit.retryAfterMs });
  }
  const phoneLimit = await takeRateLimitAsync(`app-sms:phone:${to}`, APP_LINK_LIMITS.perPhone.limit, APP_LINK_LIMITS.perPhone.windowMs);
  if (!phoneLimit.allowed) {
    throw Object.assign(new AuthorizationError("RATE_LIMITED", "We've already sent the link to this number. Check your messages.", 429), {
      retryAfterMs: phoneLimit.retryAfterMs,
    });
  }
  const branding = await getPlatformBranding(db);
  const link = `${input.origin.replace(/\/$/, "")}/download/android`;
  const result = await provider.send({ to, body: appLinkSmsBody(branding.platformName, link), channel: "sms", dltTemplateId: config.templateId });
  await db.auditLog.create({
    data: {
      actorId: null,
      action: "app_link.sms_sent",
      entityType: "sms",
      entityId: result.messageId,
      metadata: { provider: result.provider, to: `…${to.slice(-4)}` },
    },
  });
  return { sent: true };
}
