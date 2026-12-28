import type { PrismaClient } from "@docbook/database";
import { validateSeoSetting } from "../seo/validate";
import {
  decryptWebhookSecret,
  encryptWebhookSecret,
} from "../webhooks/crypto";
import { validateStorageSetting } from "../storage/record-store";
import { validateTourismFeeSetting } from "../tourism/fee-settings";
import { validateTourismPilotSetting } from "../tourism/pilot-settings";
import { announceSettingChange, listenForSettingChanges } from "./invalidation";

export type SettingSource = "database" | "environment" | "unset";

export type SettingFieldView = {
  key: string;
  category: string;
  value: string | null;
  /** Masked secret preview like ••••••••a9f2, or null when unset. */
  secretPreview: string | null;
  isSecret: boolean;
  source: SettingSource;
  envFallback: string | null;
};

const cache = new Map<string, { at: number; value: string | null }>();
/**
 * Fallback only: with Redis, a change is announced to every process and
 * their caches drop it at once (see ./invalidation). Without Redis, or while
 * it is down, other processes see a change within this time.
 */
const CACHE_TTL_MS = 60_000;

function maskSecret(raw: string): string {
  if (raw.length <= 4) return "••••••••";
  return `••••••••${raw.slice(-4)}`;
}

/** Drop this process's cached copy only. */
function dropLocal(key?: string | null) {
  if (!key) {
    cache.clear();
    return;
  }
  cache.delete(key);
}

/**
 * A setting changed: drop it here and tell every other process (web servers,
 * workers) to drop it too. Await it where the change must be visible
 * everywhere before replying.
 */
export function bustSettingCache(key?: string): Promise<void> {
  dropLocal(key);
  return announceSettingChange(key);
}

function nonemptySetting(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/**
 * Effective setting: non-empty database value, then process.env, then unset.
 * Database lookups (including misses and cleared values) are cached so callers
 * are not hitting the database on every request. Env is read when the cached
 * database value is empty, so a cleared row still falls through.
 */
export async function getSystemSetting(
  db: PrismaClient,
  key: string,
  fallbackEnvVar?: string,
): Promise<{ value: string | null; source: SettingSource }> {
  listenForSettingChanges(dropLocal);
  const cached = cache.get(key);
  let dbValue: string | null;
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    dbValue = nonemptySetting(cached.value);
  } else {
    const row = await db.systemSetting.findUnique({ where: { key } });
    if (!row) {
      dbValue = null;
    } else {
      const raw = row.isSecret
        ? row.secretValue
          ? decryptWebhookSecret(row.secretValue)
          : null
        : row.value;
      dbValue = nonemptySetting(raw);
    }
    cache.set(key, { at: Date.now(), value: dbValue });
  }

  if (dbValue) return { value: dbValue, source: "database" };

  if (fallbackEnvVar) {
    const env = nonemptySetting(process.env[fallbackEnvVar]);
    if (env) return { value: env, source: "environment" };
  }
  return { value: null, source: "unset" };
}

export async function listSettingsByCategory(
  db: PrismaClient,
  category: string,
  defs: {
    key: string;
    envFallback?: string;
    isSecret?: boolean;
  }[],
): Promise<SettingFieldView[]> {
  const rows = await db.systemSetting.findMany({ where: { category } });
  const byKey = new Map(rows.map((r) => [r.key, r]));

  return defs.map((def) => {
    const row = byKey.get(def.key);
    const env = def.envFallback
      ? process.env[def.envFallback]?.trim() || null
      : null;
    if (row) {
      if (row.isSecret || def.isSecret) {
        let preview: string | null = null;
        if (row.secretValue) {
          try {
            preview = maskSecret(decryptWebhookSecret(row.secretValue));
          } catch {
            preview = "••••••••";
          }
        }
        return {
          key: def.key,
          category,
          value: null,
          secretPreview: preview,
          isSecret: true,
          source: preview ? "database" : env ? "environment" : "unset",
          envFallback: def.envFallback ?? null,
        };
      }
      return {
        key: def.key,
        category,
        value: row.value,
        secretPreview: null,
        isSecret: false,
        source: row.value != null ? "database" : env ? "environment" : "unset",
        envFallback: def.envFallback ?? null,
      };
    }
    if (def.isSecret) {
      return {
        key: def.key,
        category,
        value: null,
        secretPreview: env ? maskSecret(env) : null,
        isSecret: true,
        source: env ? "environment" : "unset",
        envFallback: def.envFallback ?? null,
      };
    }
    return {
      key: def.key,
      category,
      value: env,
      secretPreview: null,
      isSecret: false,
      source: env ? "environment" : "unset",
      envFallback: def.envFallback ?? null,
    };
  });
}

export async function upsertSystemSetting(
  db: PrismaClient,
  input: {
    category: string;
    key: string;
    value?: string | null;
    /** Pass null to clear; omit/undefined to keep existing secret. */
    secretValue?: string | null | undefined;
    isSecret?: boolean;
    clearSecret?: boolean;
    actorId: string;
  },
) {
  const isSecret = Boolean(input.isSecret);
  const existing = await db.systemSetting.findUnique({
    where: { key: input.key },
  });

  let secretValue = existing?.secretValue ?? null;
  if (isSecret) {
    if (input.clearSecret) secretValue = null;
    else if (typeof input.secretValue === "string" && input.secretValue.length > 0) {
      secretValue = encryptWebhookSecret(input.secretValue);
    }
  }

  const row = await db.systemSetting.upsert({
    where: { key: input.key },
    create: {
      category: input.category,
      key: input.key,
      value: isSecret ? null : (input.value ?? null),
      secretValue: isSecret ? secretValue : null,
      isSecret,
      updatedById: input.actorId,
    },
    update: {
      category: input.category,
      value: isSecret ? null : (input.value ?? null),
      secretValue: isSecret ? secretValue : null,
      isSecret,
      updatedById: input.actorId,
    },
  });

  await db.auditLog.create({
    data: {
      actorId: input.actorId,
      action: "admin.system_setting_upserted",
      entityType: "system_setting",
      entityId: row.id,
      metadata: {
        key: input.key,
        category: input.category,
        isSecret,
        cleared: Boolean(input.clearSecret),
      },
    },
  });

  await bustSettingCache(input.key);
  return row;
}

/** Instant consult settings: whole numbers in a sensible range. */
function validateConsultSetting(key: string, v: string): string | null {
  if (key === "opinion.enabled") return v === "true" || v === "false" ? null : "Choose on or off.";
  if (key === "consult.enabled") return v === "true" || v === "false" ? null : "Choose on or off.";
  const n = Number(v);
  const range: Record<string, [number, number, string]> = {
    "consult.default_fee_paise": [0, 500_000_00, "Enter a price in paise (0 to 5,00,000 rupees)."],
    "consult.accept_timeout_min": [2, 60, "Choose 2 to 60 minutes."],
    "consult.doctor_share_pct": [0, 100, "Choose 0 to 100 percent."],
    "opinion.doctor_share_pct": [0, 100, "Choose 0 to 100 percent."],
    "opinion.reply_hours": [12, 168, "Choose 12 to 168 hours."],
  };
  const r = range[key];
  if (!r) return null;
  if (!Number.isInteger(n) || n < r[0] || n > r[1]) return r[2];
  return null;
}

/** Community (Q&A, articles, newsletter) settings. */
function validateCommunitySetting(key: string, v: string): string | null {
  if (key === "community.questions_enabled" || key === "community.digest_enabled") {
    return v === "true" || v === "false" ? null : "Choose on or off.";
  }
  const n = Number(v);
  const range: Record<string, [number, number, string]> = {
    "community.questions_daily_limit": [1, 20, "Choose 1 to 20 questions a day."],
    "community.digest_day": [1, 28, "Choose a day from 1 to 28."],
  };
  const r = range[key];
  if (!r) return null;
  if (!Number.isInteger(n) || n < r[0] || n > r[1]) return r[2];
  return null;
}

/** Settings validation for the `careplan.*`, `referral.*` and `offers.*` keys. */
function validateOffersSetting(key: string, v: string): string | null {
  if (["careplan.enabled", "referral.enabled", "offers.combine_coupon_credit", "points.enabled"].includes(key)) {
    return v === "true" || v === "false" ? null : "Choose on or off.";
  }
  const range: Record<string, [number, number, string]> = {
    "careplan.doctor_payout_paise": [0, 1_000_000, "Enter an amount in paise (0 to ₹10,000)."],
    "referral.credit_paise": [0, 1_000_000, "Enter an amount in paise (0 to ₹10,000)."],
    "referral.expiry_days": [1, 3650, "Choose 1 to 3650 days."],
    "points.per_visit": [1, 1000, "Choose 1 to 1000 points."],
    "points.redeem_points": [10, 100_000, "Choose 10 to 100000 points."],
    "points.redeem_value_paise": [100, 1_000_000, "Enter an amount in paise (₹1 to ₹10,000)."],
  };
  const r = range[key];
  if (!r) return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < r[0] || n > r[1]) return r[2];
  return null;
}

/** Lab tests, sponsored listings and wellness reminders (Phase C). */
function validateLabsSetting(key: string, v: string): string | null {
  if (["labs.enabled", "reach.enabled", "wellness.enabled"].includes(key)) {
    return v === "true" || v === "false" ? null : "Choose on or off.";
  }
  const range: Record<string, [number, number, string]> = {
    "labs.booking_days": [1, 30, "Choose 1 to 30 days."],
    "reach.slots_per_page": [1, 4, "Choose 1 to 4 sponsored cards."],
  };
  const r = range[key];
  if (!r) return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < r[0] || n > r[1]) return r[2];
  return null;
}

/** Store download links: https only, on the store's own host. */
const STORE_URL_HOSTS: Record<string, string[]> = {
  "general.play_store_url": ["play.google.com"],
  "general.app_store_url": ["apps.apple.com", "itunes.apple.com"],
};

/** Direct Android download (APK): any public https host, never a local one. */
function validateApkUrl(v: string): string | null {
  let url: URL;
  try {
    url = new URL(v);
  } catch {
    return "Enter a full link starting with https://";
  }
  if (url.protocol !== "https:") return "Use a https:// link.";
  const host = url.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    /^(\d+\.){3}\d+$/.test(host) ||
    host.includes(":")
  ) {
    return "Use a public https:// link (not an IP address or local host).";
  }
  return null;
}

/** For doctors / For clinics page hero (CMS → Join pages). */
function validateJoinPageSetting(key: string, v: string): string | null {
  const f = key.replace(/^join\.(doctor|clinic)_/, "");
  const lines = v.split("\n").map((l) => l.trim()).filter(Boolean);
  switch (f) {
    case "theme":
      return ["teal", "blue", "lavender", "peach"].includes(v) ? null : "Pick one of the colour themes.";
    case "visual":
      return ["preview", "art", "motion", "none"].includes(v) ? null : "Pick one of the picture options.";
    case "eyebrow":
      return v.length <= 40 ? null : "Keep it under 40 characters.";
    case "headline":
      if (v.length > 90) return "Keep the headline under 90 characters.";
      return (v.match(/\*/g) ?? []).length % 2 === 0 ? null : "Use a pair of * around the coloured words, like *not your phone line*.";
    case "support":
      return v.length <= 280 ? null : "Keep it under 280 characters.";
    case "chips":
      if (lines.length > 5) return "Up to 5 chips, one per line.";
      return lines.every((l) => l.length <= 28) ? null : "Keep each chip under 28 characters.";
    case "stats":
      if (lines.length > 3) return "Up to 3 figures, one per line.";
      return lines.every((l) => /^[^|]{1,10}\|[^|]{1,32}$/.test(l))
        ? null
        : "Write each line as figure | label, like 10 min | to set up (figure up to 10 characters).";
    case "signup_title":
      return v.length <= 48 ? null : "Keep it under 48 characters.";
    case "signup_note":
      return v.length <= 140 ? null : "Keep it under 140 characters.";
    default:
      return null;
  }
}

/**
 * Check a plain (non-secret) setting value before saving.
 * Returns a message for the admin, or null when the value is fine.
 */
export function validateSettingValue(
  key: string,
  value: string | null | undefined,
): string | null {
  const v = value?.trim();
  if (!v) return null;
  if (key.startsWith("storage.")) return validateStorageSetting(key, v);
  if (key === "general.android_apk_url") return validateApkUrl(v);
  if (key.startsWith("consult.") || key.startsWith("opinion.")) return validateConsultSetting(key, v);
  if (key.startsWith("community.")) return validateCommunitySetting(key, v);
  if (key.startsWith("careplan.") || key.startsWith("referral.") || key.startsWith("offers.") || key.startsWith("points.")) return validateOffersSetting(key, v);
  if (key.startsWith("labs.") || key.startsWith("reach.") || key.startsWith("wellness.")) return validateLabsSetting(key, v);
  if (key === "tourism.enabled" || key.startsWith("tourism.partner_")) return v === "true" || v === "false" ? null : "Choose on or off.";
  if (key.startsWith("tourism.fee_")) return validateTourismFeeSetting(key, v);
  if (key === "tourism.pilot_cities" || key === "tourism.max_open_cases") return validateTourismPilotSetting(key, v);
  if (key.startsWith("seo.")) return validateSeoSetting(key, v);
  if (key === "payments.invoice_seller_gstin") {
    return /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/i.test(v) ? null : "Enter the 15-character GSTIN, like 22AAAAA0000A1Z5.";
  }
  if (key === "payments.invoice_seller_email") {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? null : "Enter a full email address.";
  }
  if (key === "payouts.gst_on_fee_percent") {
    return ["0", "5", "12", "18"].includes(v) ? null : "Choose 0, 5, 12 or 18 percent.";
  }
  if (key === "payouts.schedule_note") return v.length <= 160 ? null : "Keep it under 160 characters.";
  if (key.startsWith("join.")) return validateJoinPageSetting(key, v);
  if (key === "site.header_icons") return v === "true" || v === "false" ? null : "Pick on or off.";
  if (key === "analytics.first_party" || key === "analytics.respect_dnt") {
    return v === "true" || v === "false" ? null : "Pick on or off.";
  }
  if (key === "analytics.weekly_digest") return v === "true" || v === "false" ? null : "Pick on or off.";
  if (key === "analytics.digest_recipients") {
    const list = v.split(",").map((x) => x.trim()).filter(Boolean);
    if (list.length > 20) return "Add up to 20 email addresses.";
    const bad = list.find((x) => !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(x));
    return bad ? `"${bad}" is not an email address.` : null;
  }
  if (key === "analytics.retention_days") {
    const n = Number(v);
    return Number.isInteger(n) && n >= 30 && n <= 1095 ? null : "Use a whole number of days from 30 to 1095.";
  }
  if (key === "analytics.ga4_measurement_id") {
    return /^G-[A-Z0-9]{4,16}$/.test(v) ? null : "Enter the GA4 measurement ID, like G-AB12CD34EF.";
  }
  if (key === "analytics.meta_pixel_id") {
    return /^\d{10,20}$/.test(v) ? null : "Enter the numeric Meta Pixel ID (10 to 20 digits).";
  }
  if (key === "sms.app_link_template_id") return /^\d{6,30}$/.test(v) ? null : "Enter the numeric DLT template id.";
  const hosts = STORE_URL_HOSTS[key];
  if (hosts) {
    let url: URL;
    try {
      url = new URL(v);
    } catch {
      return "Enter a full link starting with https://";
    }
    if (url.protocol !== "https:" || !hosts.includes(url.hostname)) {
      return `Use a https:// link on ${hosts[0]}.`;
    }
  }
  return null;
}

/** Field definitions for the Settings hub (env fallbacks named only). */
export const SETTINGS_DEFS = {
  general: [
    { key: "general.platform_name" },
    { key: "general.tagline" },
    { key: "general.support_email" },
    { key: "general.support_phone" },
    { key: "general.timezone" },
    { key: "general.default_locale" },
    { key: "general.default_theme" },
    { key: "general.maintenance_mode" },
    { key: "general.maintenance_banner" },
    { key: "general.play_store_url" },
    { key: "general.app_store_url" },
    { key: "general.android_apk_url" },
    { key: "general.logo_url" },
    { key: "general.logo_dark_url" },
    { key: "general.favicon_url" },
    { key: "general.og_image_url" },
  ],
  email: [
    { key: "email.from", envFallback: "EMAIL_FROM" },
    { key: "email.reply_to" },
    {
      key: "email.resend_api_key",
      envFallback: "RESEND_API_KEY",
      isSecret: true,
    },
  ],
  sms: [
    {
      key: "sms.twilio_account_sid",
      envFallback: "TWILIO_ACCOUNT_SID",
      isSecret: true,
    },
    {
      key: "sms.twilio_auth_token",
      envFallback: "TWILIO_AUTH_TOKEN",
      isSecret: true,
    },
    { key: "sms.twilio_from", envFallback: "TWILIO_FROM" },
    { key: "sms.dlt_entity_id", envFallback: "DLT_ENTITY_ID" },
    { key: "sms.dlt_api_key", envFallback: "DLT_API_KEY", isSecret: true },
    { key: "sms.app_link_template_id" },
    { key: "sms.brand_name" },
  ],
  whatsapp: [
    { key: "whatsapp.from", envFallback: "TWILIO_WHATSAPP_FROM" },
    { key: "whatsapp.channel", envFallback: "SMS_CHANNEL" },
  ],
  payments: [
    { key: "payments.razorpay_key_id", envFallback: "RAZORPAY_KEY_ID" },
    {
      key: "payments.razorpay_key_secret",
      envFallback: "RAZORPAY_KEY_SECRET",
      isSecret: true,
    },
    {
      key: "payments.razorpay_webhook_secret",
      envFallback: "RAZORPAY_WEBHOOK_SECRET",
      isSecret: true,
    },
    { key: "payments.platform_fee_bps", envFallback: "PLATFORM_FEE_BPS" },
    { key: "payments.invoice_seller_name", envFallback: "INVOICE_SELLER_NAME" },
    {
      key: "payments.invoice_seller_gstin",
      envFallback: "INVOICE_SELLER_GSTIN",
    },
    { key: "payments.invoice_seller_address", envFallback: "INVOICE_SELLER_ADDRESS" },
    { key: "payments.invoice_seller_email", envFallback: "INVOICE_SELLER_EMAIL" },
    { key: "payments.invoice_seller_phone", envFallback: "INVOICE_SELLER_PHONE" },
    { key: "payouts.gst_on_fee_percent" },
    { key: "payouts.schedule_note" },
  ],
  security: [
    { key: "security.api_rate_limit", envFallback: "API_RATE_LIMIT" },
    { key: "security.api_rate_window_ms", envFallback: "API_RATE_WINDOW_MS" },
    {
      key: "security.oauth_access_token_ttl_sec",
      envFallback: "OAUTH_ACCESS_TOKEN_TTL_SEC",
    },
  ],
  storage: [
    { key: "storage.provider", envFallback: "STORAGE_PROVIDER" },
    { key: "storage.s3_bucket", envFallback: "S3_BUCKET" },
    { key: "storage.s3_region", envFallback: "S3_REGION" },
    { key: "storage.s3_endpoint", envFallback: "S3_ENDPOINT" },
    { key: "storage.s3_access_key_id", envFallback: "S3_ACCESS_KEY_ID", isSecret: true },
    { key: "storage.s3_secret_access_key", envFallback: "S3_SECRET_ACCESS_KEY", isSecret: true },
    { key: "storage.s3_force_path_style", envFallback: "S3_FORCE_PATH_STYLE" },
    { key: "storage.reports_folder" },
    { key: "storage.prescriptions_folder" },
    { key: "storage.other_folder" },
  ],
  consult: [
    { key: "consult.enabled" },
    { key: "consult.default_fee_paise" },
    { key: "consult.accept_timeout_min" },
    { key: "consult.doctor_share_pct" },
    { key: "opinion.enabled" },
    { key: "opinion.doctor_share_pct" },
    { key: "opinion.reply_hours" },
  ],
  offers: [
    { key: "careplan.enabled" },
    { key: "careplan.doctor_payout_paise" },
    { key: "referral.enabled" },
    { key: "referral.credit_paise" },
    { key: "referral.expiry_days" },
    { key: "offers.combine_coupon_credit" },
    { key: "points.enabled" },
    { key: "points.per_visit" },
    { key: "points.redeem_points" },
    { key: "points.redeem_value_paise" },
  ],
  labs: [
    { key: "labs.enabled" },
    { key: "labs.booking_days" },
    { key: "reach.enabled" },
    { key: "reach.slots_per_page" },
    { key: "wellness.enabled" },
    { key: "tourism.enabled" },
    { key: "tourism.pilot_cities" },
    { key: "tourism.max_open_cases" },
    { key: "tourism.partner_travel_agent" },
    { key: "tourism.partner_hotel" },
    { key: "tourism.partner_transport" },
    { key: "tourism.partner_local_helper" },
    { key: "tourism.partner_interpreter" },
    { key: "tourism.fee_amount" },
    { key: "tourism.fee_gst_rate" },
    { key: "tourism.fee_gst_included" },
    { key: "tourism.fee_refund_new" },
    { key: "tourism.fee_refund_planning" },
    { key: "tourism.fee_refund_confirmed" },
  ],
  community: [
    { key: "community.questions_enabled" },
    { key: "community.questions_daily_limit" },
    { key: "community.digest_enabled" },
    { key: "community.digest_day" },
  ],
  site: [
    { key: "site.header_icons" },
  ],
  join_doctor: [
    { key: "join.doctor_theme" },
    { key: "join.doctor_visual" },
    { key: "join.doctor_eyebrow" },
    { key: "join.doctor_headline" },
    { key: "join.doctor_support" },
    { key: "join.doctor_chips" },
    { key: "join.doctor_stats" },
    { key: "join.doctor_signup_title" },
    { key: "join.doctor_signup_note" },
  ],
  join_clinic: [
    { key: "join.clinic_theme" },
    { key: "join.clinic_visual" },
    { key: "join.clinic_eyebrow" },
    { key: "join.clinic_headline" },
    { key: "join.clinic_support" },
    { key: "join.clinic_chips" },
    { key: "join.clinic_stats" },
    { key: "join.clinic_signup_title" },
    { key: "join.clinic_signup_note" },
  ],
  analytics: [
    { key: "analytics.ga4_measurement_id" },
    { key: "analytics.meta_pixel_id" },
    { key: "analytics.first_party" },
    { key: "analytics.respect_dnt" },
    { key: "analytics.retention_days" },
    { key: "analytics.weekly_digest" },
    { key: "analytics.digest_recipients" },
  ],
  seo: [
    { key: "seo.title_template" },
    { key: "seo.default_description" },
    { key: "seo.keywords" },
    { key: "seo.twitter_handle" },
    { key: "seo.google_verification" },
    { key: "seo.bing_verification" },
    { key: "seo.yandex_verification" },
    { key: "seo.noindex_site" },
    { key: "seo.extra_disallow" },
    { key: "seo.indexnow_key" },
    { key: "seo.org_legal_name" },
    { key: "seo.org_logo_url" },
    { key: "seo.org_same_as" },
    { key: "seo.org_phone" },
    { key: "seo.org_email" },
    { key: "seo.org_address" },
    { key: "seo.home_faq" },
    { key: "seo.speakable" },
    { key: "seo.medical_review_note" },
    { key: "seo.ai_crawlers" },
    { key: "seo.llms_enabled" },
    { key: "seo.llms_summary" },
  ],
  ai: [
    {
      key: "ai.openai_api_key",
      envFallback: "OPENAI_API_KEY",
      isSecret: true,
    },
    { key: "ai.openai_base_url", envFallback: "OPENAI_BASE_URL" },
    { key: "ai.openai_model", envFallback: "OPENAI_MODEL" },
  ],
} as const;

export type SettingsCategory = keyof typeof SETTINGS_DEFS;

export function isSettingsCategory(v: string): v is SettingsCategory {
  return Object.prototype.hasOwnProperty.call(SETTINGS_DEFS, v);
}

export type SettingsTestResult = {
  ok: boolean;
  latencyMs: number;
  providerMessage: string;
};

/** Connectivity / config check for a settings category (no secret values returned). */
export async function testSettingsCategory(
  db: PrismaClient,
  category: SettingsCategory,
  input?: { to?: string },
): Promise<SettingsTestResult> {
  const started = Date.now();
  const fields = await listSettingsByCategory(
    db,
    category,
    [...SETTINGS_DEFS[category]],
  );

  if (category === "email") {
    const from =
      fields.find((f) => f.key === "email.from")?.value ||
      process.env.EMAIL_FROM?.trim() ||
      null;
    const hasKey =
      fields.find((f) => f.key === "email.resend_api_key")?.source !== "unset" ||
      Boolean(process.env.RESEND_API_KEY?.trim());
    if (!from) {
      return {
        ok: false,
        latencyMs: Date.now() - started,
        providerMessage: "EMAIL_FROM / email.from is not set.",
      };
    }
    if (!hasKey) {
      return {
        ok: true,
        latencyMs: Date.now() - started,
        providerMessage: `Console provider ready (from=${from}). Set Resend API key for live send.`,
      };
    }
    if (input?.to) {
      const { getEmailProvider } = await import("../notifications/provider");
      // Prefer DB-resolved values by temporarily not overriding env; provider still reads env.
      // Hub saves to DB; live send still uses getEmailProvider until providers are wired to SystemSetting.
      try {
        const provider = getEmailProvider();
        await provider.send({
          to: input.to,
          subject: "DoctorX settings test",
          text: "This is a test email from DoctorX admin settings.",
        });
        return {
          ok: true,
          latencyMs: Date.now() - started,
          providerMessage: `Sent via ${provider.name} to ${input.to}.`,
        };
      } catch (err) {
        return {
          ok: false,
          latencyMs: Date.now() - started,
          providerMessage:
            err instanceof Error ? err.message : "Email send failed.",
        };
      }
    }
    return {
      ok: true,
      latencyMs: Date.now() - started,
      providerMessage: `Email credentials present (from=${from}).`,
    };
  }

  if (category === "sms" || category === "whatsapp") {
    const required =
      category === "sms"
        ? ["sms.twilio_account_sid", "sms.twilio_auth_token", "sms.twilio_from"]
        : ["whatsapp.from"];
    const missing = required.filter(
      (k) => fields.find((f) => f.key === k)?.source === "unset",
    );
    if (missing.length) {
      return {
        ok: false,
        latencyMs: Date.now() - started,
        providerMessage: `Missing: ${missing.join(", ")}.`,
      };
    }
    return {
      ok: true,
      latencyMs: Date.now() - started,
      providerMessage: `${category} credentials look configured (dry check).`,
    };
  }

  if (category === "payments") {
    const keyId = fields.find((f) => f.key === "payments.razorpay_key_id");
    const secret = fields.find((f) => f.key === "payments.razorpay_key_secret");
    if (keyId?.source === "unset" || secret?.source === "unset") {
      return {
        ok: false,
        latencyMs: Date.now() - started,
        providerMessage: "Razorpay key id/secret not set.",
      };
    }
    return {
      ok: true,
      latencyMs: Date.now() - started,
      providerMessage: "Razorpay credentials present (dry check).",
    };
  }

  if (category === "storage") {
    const { testStorage } = await import("../storage/record-store");
    return testStorage(db);
  }

  if (category === "ai") {
    const { testOpenAiConnection } = await import("./openai");
    return testOpenAiConnection(db);
  }

  return {
    ok: true,
    latencyMs: Date.now() - started,
    providerMessage: `${category} settings readable.`,
  };
}
