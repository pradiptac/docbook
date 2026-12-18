export const SETTINGS_SECTIONS = [
  {
    id: "general",
    label: "General & Branding",
    description:
      "Platform name, brand assets, support contacts, locale, and maintenance.",
  },
  {
    id: "email",
    label: "Email / SMTP",
    description: "Outbound email provider, From address, and test send.",
  },
  {
    id: "sms",
    label: "SMS & DLT",
    description: "SMS credentials and India DLT template registration.",
  },
  {
    id: "whatsapp",
    label: "WhatsApp",
    description: "WhatsApp channel preference and sender identity.",
  },
  {
    id: "payments",
    label: "Payments & Billing",
    description: "Gateway keys, platform fee, and invoice seller block.",
  },
  {
    id: "ai",
    label: "AI Assistant",
    description:
      "OpenAI-compatible API key, base URL, and model for booking intent.",
  },
  {
    id: "plans",
    label: "Plans & Subscriptions",
    description: "Plan catalogue. Live subscription grants stay under Operations.",
  },
  {
    id: "localization",
    label: "Localization & Languages",
    description: "Spoken languages and Indian states catalogs.",
  },
  {
    id: "master-data",
    label: "Master Data / Catalogs",
    description: "Specialities, qualifications, departments, and councils.",
  },
  {
    id: "templates",
    label: "Notification Templates",
    description: "Email, SMS, and push notification templates plus SEO pages.",
  },
  {
    id: "integrations",
    label: "Integrations & Sandbox",
    description: "Sandbox tenants and read-only integration env status.",
  },
  {
    id: "security",
    label: "Security & Audit Policies",
    description: "Rate limits, OAuth TTL, and links to users and audit.",
  },
] as const;

export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]["id"];

export const SETTINGS_FIELD_LABELS: Record<string, string> = {
  "general.platform_name": "Platform name",
  "general.tagline": "Tagline",
  "general.support_email": "Support email",
  "general.support_phone": "Support phone",
  "general.timezone": "Default timezone",
  "general.default_locale": "Default locale",
  "general.default_theme": "Default theme",
  "general.maintenance_mode": "Maintenance mode (true/false)",
  "general.maintenance_banner": "Maintenance banner",
  "general.logo_url": "Light logo URL",
  "general.logo_dark_url": "Dark logo URL",
  "general.favicon_url": "Favicon URL",
  "general.og_image_url": "Open Graph image URL",
  "email.from": "From address",
  "email.reply_to": "Reply-To",
  "email.resend_api_key": "Resend API key",
  "sms.twilio_account_sid": "Twilio Account SID",
  "sms.twilio_auth_token": "Twilio Auth Token",
  "sms.twilio_from": "Twilio From number",
  "sms.dlt_entity_id": "DLT Entity ID",
  "sms.dlt_api_key": "DLT API key",
  "whatsapp.from": "WhatsApp From",
  "whatsapp.channel": "SMS / WhatsApp channel preference",
  "payments.razorpay_key_id": "Razorpay Key ID",
  "payments.razorpay_key_secret": "Razorpay Key Secret",
  "payments.razorpay_webhook_secret": "Razorpay Webhook Secret",
  "payments.platform_fee_bps": "Platform fee (basis points)",
  "payments.invoice_seller_name": "Invoice seller name",
  "payments.invoice_seller_gstin": "Invoice seller GSTIN",
  "ai.openai_api_key": "OpenAI API key",
  "ai.openai_base_url": "OpenAI base URL",
  "ai.openai_model": "OpenAI model",
  "security.api_rate_limit": "API rate limit",
  "security.api_rate_window_ms": "API rate window (ms)",
  "security.oauth_access_token_ttl_sec": "OAuth access token TTL (sec)",
};

/** Branding asset keys are managed via Brand assets upload, not text fields. */
export const BRANDING_ASSET_FIELD_KEYS = new Set([
  "general.logo_url",
  "general.logo_dark_url",
  "general.favicon_url",
  "general.og_image_url",
]);

/** Shown as input placeholders. Keep aligned with OPENAI_DEFAULT_* in business-logic. */
export const SETTINGS_FIELD_PLACEHOLDERS: Record<string, string> = {
  "ai.openai_base_url": "https://api.openai.com/v1",
  "ai.openai_model": "gpt-4o-mini",
};

export const FORM_SECTIONS = new Set([
  "general",
  "email",
  "sms",
  "whatsapp",
  "payments",
  "ai",
  "security",
]);

export function parseSection(
  raw: string | string[] | undefined,
): SettingsSectionId {
  const v = typeof raw === "string" ? raw : "general";
  return (
    SETTINGS_SECTIONS.find((s) => s.id === v)?.id ?? "general"
  ) as SettingsSectionId;
}

/** Legacy settings deep-links that moved to /admin/cms. */
export function resolveCmsRedirect(
  section: string,
  tab: string | undefined,
): string | null {
  if (section === "landing") {
    if (tab === "frontpage") return "/admin/cms?category=home&tab=content";
    if (tab === "clinic") return "/admin/cms?category=landing&tab=clinic";
    return "/admin/cms?category=landing&tab=doctor";
  }
  if (section === "templates" && tab === "frontpage") {
    return "/admin/cms?category=home&tab=content";
  }
  if (section === "templates" && tab === "landing") {
    return "/admin/cms?category=landing&tab=doctor";
  }
  return null;
}
