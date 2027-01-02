import { LOCALE_LABELS, LOCALES } from "@docbook/i18n";
import { DOCBOOK_THEMES } from "@/lib/themes";

export type SettingOption = { value: string; label: string };

/** Commonly used zones first; the rest come from the browser's IANA list. */
const PREFERRED_TIMEZONES: SettingOption[] = [
  { value: "Asia/Kolkata", label: "India Standard Time (Asia/Kolkata)" },
  { value: "Asia/Dubai", label: "Gulf Standard Time (Asia/Dubai)" },
  { value: "Asia/Singapore", label: "Singapore (Asia/Singapore)" },
  { value: "Europe/London", label: "UK (Europe/London)" },
  { value: "America/New_York", label: "US Eastern (America/New_York)" },
  { value: "UTC", label: "UTC" },
];

function allTimezones(): SettingOption[] {
  const preferred = new Set(PREFERRED_TIMEZONES.map((o) => o.value));
  let zones: string[] = [];
  try {
    zones = (
      Intl as unknown as { supportedValuesOf?: (k: string) => string[] }
    ).supportedValuesOf?.("timeZone") ?? [];
  } catch {
    zones = [];
  }
  return [
    ...PREFERRED_TIMEZONES,
    ...zones
      .filter((z) => !preferred.has(z))
      .map((z) => ({ value: z, label: z.replace(/_/g, " ") })),
  ];
}

/**
 * Settings picked from a fixed list instead of typed. An empty value means
 * "not set" (falls back to the environment or the built-in default).
 */
export function settingOptions(key: string): SettingOption[] | null {
  switch (key) {
    case "general.timezone":
      return allTimezones();
    case "general.default_locale":
      return LOCALES.map((code) => ({
        value: code,
        label:
          code === "en"
            ? LOCALE_LABELS[code].native
            : `${LOCALE_LABELS[code].native} (${LOCALE_LABELS[code].english})`,
      }));
    case "general.default_theme":
      return DOCBOOK_THEMES.map((t) => ({ value: t.id, label: t.label }));
    case "analytics.first_party":
    case "analytics.respect_dnt":
    case "analytics.weekly_digest":
    case "alerts.email":
      return [
        { value: "true", label: "On (default)" },
        { value: "false", label: "Off" },
      ];
    case "payouts.gst_on_fee_percent":
      return [
        { value: "18", label: "18% (default)" },
        { value: "12", label: "12%" },
        { value: "5", label: "5%" },
        { value: "0", label: "0% (no GST on the fee)" },
      ];
    case "seo.noindex_site":
      return [
        { value: "false", label: "Off: search engines may index the site (default)" },
        { value: "true", label: "On: hide the whole site (staging or before launch)" },
      ];
    case "seo.speakable":
    case "seo.llms_enabled":
      return [
        { value: "true", label: "On (default)" },
        { value: "false", label: "Off" },
      ];
    case "seo.ai_crawlers":
      return [
        { value: "allow", label: "Allow all AI bots to read public pages (most citations, default)" },
        { value: "search_only", label: "Allow AI search and answer bots, block AI training bots" },
        { value: "block", label: "Block all AI bots" },
      ];
    case "join.doctor_theme":
    case "join.clinic_theme":
      return [
        { value: "teal", label: "Teal (doctor default)" },
        { value: "blue", label: "Blue (clinic default)" },
        { value: "lavender", label: "Lavender" },
        { value: "peach", label: "Peach" },
      ];
    case "join.doctor_visual":
    case "join.clinic_visual":
      return [
        { value: "preview", label: "Booking page preview with live notes (default)" },
        { value: "art", label: "Medical illustration" },
        { value: "motion", label: "Moving medical illustration" },
        { value: "none", label: "No picture" },
      ];
    case "site.header_icons":
      return [
        { value: "true", label: "On: medical icons next to menu links (default)" },
        { value: "false", label: "Off: text-only menu" },
      ];
    case "general.maintenance_mode":
      return [
        { value: "false", label: "Off — site is live" },
        { value: "true", label: "On — show maintenance banner" },
      ];
    case "storage.provider":
      return [
        { value: "local", label: "Local disk on the server" },
        { value: "s3", label: "S3-compatible bucket (AWS S3, R2, Wasabi, Spaces, MinIO)" },
      ];
    case "storage.s3_region":
      return [
        { value: "ap-south-1", label: "Asia Pacific (Mumbai) ap-south-1" },
        { value: "ap-south-2", label: "Asia Pacific (Hyderabad) ap-south-2" },
        { value: "ap-southeast-1", label: "Asia Pacific (Singapore) ap-southeast-1" },
        { value: "me-central-1", label: "Middle East (UAE) me-central-1" },
        { value: "eu-west-2", label: "Europe (London) eu-west-2" },
        { value: "eu-central-1", label: "Europe (Frankfurt) eu-central-1" },
        { value: "us-east-1", label: "US East (N. Virginia) us-east-1" },
        { value: "us-west-2", label: "US West (Oregon) us-west-2" },
        { value: "auto", label: "auto (Cloudflare R2)" },
      ];
    case "storage.s3_force_path_style":
      return [
        { value: "false", label: "Off: bucket.host style (AWS, R2, Wasabi)" },
        { value: "true", label: "On: host/bucket style (MinIO, some self-hosted)" },
      ];
    case "consult.enabled":
      return [
        { value: "true", label: "On: patients can start instant consults (default)" },
        { value: "false", label: "Off: hide instant consults" },
      ];
    case "consult.default_fee_paise":
      return [0, 14_900, 19_900, 24_900, 29_900, 39_900, 49_900, 59_900, 69_900, 79_900, 99_900].map((p) => ({
        value: String(p),
        label: p === 0 ? "Free" : `₹${p / 100}${p === 39_900 ? " (default)" : ""}`,
      }));
    case "consult.accept_timeout_min":
      return [5, 10, 15, 20, 30].map((m) => ({ value: String(m), label: `${m} minutes${m === 10 ? " (default)" : ""}` }));
    case "consult.doctor_share_pct":
      return [50, 60, 70, 75, 80, 85, 90].map((p) => ({ value: String(p), label: `${p}% to the doctor${p === 80 ? " (default)" : ""}` }));
    case "opinion.enabled":
      return [
        { value: "true", label: "On: patients can ask for written second opinions (default)" },
        { value: "false", label: "Off: hide second opinions" },
      ];
    case "opinion.doctor_share_pct":
      return [60, 70, 75, 80, 85, 90].map((p) => ({ value: String(p), label: `${p}% to the doctor${p === 80 ? " (default)" : ""}` }));
    case "opinion.reply_hours":
      return [24, 48, 72, 96, 120].map((h) => ({ value: String(h), label: `${h} hours${h === 72 ? " (default)" : ""}` }));
    case "careplan.enabled":
      return [
        { value: "false", label: "Off: hide care plans from patients (default)" },
        { value: "true", label: "On: patients can buy care plans" },
      ];
    case "careplan.doctor_payout_paise":
      return [10_000, 15_000, 20_000, 25_000, 30_000, 40_000, 50_000].map((p) => ({
        value: String(p),
        label: `₹${p / 100} per covered consult${p === 20_000 ? " (default)" : ""}`,
      }));
    case "referral.enabled":
      return [
        { value: "true", label: "On: patients can invite friends (default)" },
        { value: "false", label: "Off: hide refer and earn" },
      ];
    case "referral.credit_paise":
      return [5_000, 10_000, 15_000, 20_000, 25_000, 50_000].map((p) => ({
        value: String(p),
        label: `₹${p / 100} each${p === 10_000 ? " (default)" : ""}`,
      }));
    case "referral.expiry_days":
      return [30, 60, 90, 180, 365].map((d) => ({ value: String(d), label: `${d} days${d === 90 ? " (default)" : ""}` }));
    case "points.enabled":
      return [
        { value: "true", label: "On: patients earn care points (default)" },
        { value: "false", label: "Off: hide care points" },
      ];
    case "points.per_visit":
      return [10, 20, 30, 50].map((p) => ({
        value: String(p),
        label: `${p} points per visit${p === 20 ? " (default)" : ""}; other actions scale with it`,
      }));
    case "points.redeem_points":
      return [100, 200, 300, 500].map((p) => ({ value: String(p), label: `${p} points${p === 200 ? " (default)" : ""}` }));
    case "points.redeem_value_paise":
      return [5_000, 10_000, 15_000, 20_000].map((p) => ({
        value: String(p),
        label: `₹${p / 100} off${p === 10_000 ? " (default)" : ""}`,
      }));
    case "offers.combine_coupon_credit":
      return [
        { value: "false", label: "No: a coupon or credit, not both (default)" },
        { value: "true", label: "Yes: credit can be used with a coupon" },
      ];
    case "labs.enabled":
      return [
        { value: "true", label: "On: patients can order lab tests (default)" },
        { value: "false", label: "Off: hide lab tests" },
      ];
    case "labs.booking_days":
      return [3, 5, 7, 10, 14, 21, 30].map((d) => ({ value: String(d), label: `${d} days ahead${d === 7 ? " (default)" : ""}` }));
    case "reach.enabled":
      return [
        { value: "true", label: "On: serve and sell sponsored listings (default)" },
        { value: "false", label: "Off: no sponsored cards, packages hidden" },
      ];
    case "reach.slots_per_page":
      return [1, 2, 3, 4].map((n) => ({ value: String(n), label: `${n} sponsored card${n > 1 ? "s" : ""} at most${n === 2 ? " (default)" : ""}` }));
    case "wellness.enabled":
      return [
        { value: "true", label: "On: patients can turn on wellness reminders (default)" },
        { value: "false", label: "Off: no water, movement or checkup reminders" },
      ];
    case "activity.enabled":
      return [
        { value: "false", label: "Off (default)" },
        { value: "true", label: "On: patients can record steps and workouts" },
      ];
    case "activity.target_needs_plan":
      return [
        { value: "false", label: "No (default): doctors can set a target for any patient of theirs" },
        { value: "true", label: "Yes: only for patients with a care plan" },
      ];
    case "alerts.whatsapp":
      return [
        { value: "false", label: "Off (default)" },
        { value: "true", label: "On: to Super Admins with a mobile number" },
      ];
    case "activity.phone_sync":
      return [
        { value: "false", label: "Off (default)" },
        { value: "true", label: "On: patients can connect Health Connect or Apple Health" },
      ];
    case "activity.points":
      return [
        { value: "true", label: "On: a day with activity earns care points (default)" },
        { value: "false", label: "Off: activity earns no points" },
      ];
    case "tourism.enabled":
      return [
        { value: "false", label: "Off (default)" },
        { value: "true", label: "On: patients, coordinators, travel partners and the providers they ask can use it" },
      ];
    case "tourism.fee_gst_rate":
      return [
        { value: "0", label: "0% (no GST)" },
        { value: "5", label: "5%" },
        { value: "12", label: "12%" },
        { value: "18", label: "18%" },
        { value: "28", label: "28%" },
        { value: "40", label: "40%" },
      ];
    case "tourism.fee_gst_included":
      return [
        { value: "true", label: "Yes: the patient pays exactly the fee amount (default)" },
        { value: "false", label: "No: GST is added on top" },
      ];
    case "tourism.partner_travel_agent":
    case "tourism.partner_hotel":
    case "tourism.partner_transport":
    case "tourism.partner_local_helper":
    case "tourism.partner_interpreter":
      return [
        { value: "true", label: "Open: new businesses can apply (default)" },
        { value: "false", label: "Closed: no new applications" },
      ];
    case "community.questions_enabled":
      return [
        { value: "true", label: "On: patients can ask public questions (default)" },
        { value: "false", label: "Off: hide the ask form" },
      ];
    case "community.questions_daily_limit":
      return [1, 2, 3, 5, 10, 20].map((n) => ({ value: String(n), label: `${n} a day per patient${n === 3 ? " (default)" : ""}` }));
    case "community.digest_enabled":
      return [
        { value: "true", label: "On: send the monthly patient digest (default)" },
        { value: "false", label: "Off: no scheduled digest" },
      ];
    case "community.digest_day":
      return [1, 2, 3, 5, 7, 10, 15, 20, 25, 28].map((d) => ({ value: String(d), label: `Day ${d} of the month${d === 1 ? " (default)" : ""}` }));
    case "whatsapp.channel":
      return [
        { value: "sms", label: "SMS" },
        { value: "whatsapp", label: "WhatsApp" },
      ];
    default:
      return null;
  }
}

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
    id: "consult",
    label: "Instant consults",
    description: "Default price, how long patients wait before a refund, and the doctor's share.",
  },
  {
    id: "offers",
    label: "Plans and offers",
    description: "Patient care plans, referral credit, care points and how offers combine at checkout. Coupons are managed under Coupons.",
  },
  {
    id: "labs",
    label: "Lab tests and reach",
    description: "Patient lab test orders, sponsored listings (view packages are managed under Sponsored listings), wellness reminders, the health tracker and medical tourism.",
  },
  {
    id: "community",
    label: "Health Q&A and newsletter",
    description: "Public questions, the daily ask limit and the monthly patient digest.",
  },
  {
    id: "alerts",
    label: "Alerts",
    description: "Who hears about it when errors rise, payments fail or background jobs stop. Super Admins always get a notice in DoctorX. See Admin → Errors and alerts.",
  },
  {
    id: "analytics",
    label: "Analytics and tracking",
    description: "DoctorX's own visitor counting (Admin → Analytics), plus Google Analytics 4 and Meta Pixel on public pages. Leave an ID empty to turn that tracker off.",
  },
  {
    id: "seo",
    label: "SEO, AEO and GEO",
    description: "How the site appears in Google and Bing (SEO), in answer boxes and voice search (AEO), and in AI assistants such as ChatGPT, Gemini and Perplexity (GEO).",
  },
  {
    id: "ai",
    label: "AI Assistant",
    description:
      "OpenAI-compatible API key, base URL, and model for booking intent.",
  },
  {
    id: "storage",
    label: "Storage (reports & prescriptions)",
    description:
      "S3 bucket and folders for patients' reports and prescriptions.",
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
  "join.doctor_theme": "Colour theme",
  "join.doctor_visual": "Picture under the text",
  "join.doctor_eyebrow": "Small label above the headline",
  "join.doctor_headline": "Headline",
  "join.doctor_support": "Text under the headline",
  "join.doctor_chips": "Chips (one per line)",
  "join.doctor_stats": "Figures (one per line: figure | label)",
  "join.doctor_signup_title": "Sign-up card title",
  "join.doctor_signup_note": "Sign-up card note",
  "join.clinic_theme": "Colour theme",
  "join.clinic_visual": "Picture under the text",
  "join.clinic_eyebrow": "Small label above the headline",
  "join.clinic_headline": "Headline",
  "join.clinic_support": "Text under the headline",
  "join.clinic_chips": "Chips (one per line)",
  "join.clinic_stats": "Figures (one per line: figure | label)",
  "join.clinic_signup_title": "Sign-up card title",
  "join.clinic_signup_note": "Sign-up card note",
  "general.platform_name": "Platform name",
  "general.tagline": "Tagline",
  "general.support_email": "Support email",
  "general.support_phone": "Support phone",
  "general.timezone": "Default timezone",
  "general.default_locale": "Default locale",
  "general.default_theme": "Default theme",
  "general.maintenance_mode": "Maintenance mode",
  "general.maintenance_banner": "Maintenance banner",
  "general.play_store_url": "Google Play app link",
  "general.app_store_url": "Apple App Store app link",
  "general.android_apk_url": "Android app download link (APK, used until there is a Google Play link)",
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
  "sms.brand_name": "Name used in SMS texts",
  "whatsapp.from": "WhatsApp From",
  "whatsapp.channel": "SMS / WhatsApp channel preference",
  "payments.razorpay_key_id": "Razorpay Key ID",
  "payments.razorpay_key_secret": "Razorpay Key Secret",
  "payments.razorpay_webhook_secret": "Razorpay Webhook Secret",
  "payments.platform_fee_bps": "Platform fee (basis points)",
  "payments.invoice_seller_name": "Invoice seller name",
  "payments.invoice_seller_gstin": "Invoice seller GSTIN",
  "payments.invoice_seller_address": "Invoice seller address",
  "payments.invoice_seller_email": "Invoice seller email",
  "payments.invoice_seller_phone": "Invoice seller phone",
  "payouts.gst_on_fee_percent": "GST on the platform fee (taken from payouts)",
  "payouts.schedule_note": "Payout schedule shown to doctors and clinics",
  "ai.openai_api_key": "OpenAI API key",
  "ai.openai_base_url": "OpenAI base URL",
  "ai.openai_model": "OpenAI model",
  "storage.provider": "Where files are kept",
  "storage.s3_bucket": "S3 bucket name",
  "storage.s3_region": "Region",
  "storage.s3_endpoint": "Custom endpoint (R2, Wasabi, Spaces, MinIO)",
  "storage.s3_access_key_id": "Access key ID",
  "storage.s3_secret_access_key": "Secret access key",
  "storage.s3_force_path_style": "Path-style URLs",
  "storage.reports_folder": "Reports folder (lab reports, scans, discharge)",
  "storage.prescriptions_folder": "Prescriptions folder",
  "storage.other_folder": "Other files folder (bills, other)",
  "consult.enabled": "Instant consults",
  "consult.default_fee_paise": "Default price (when no speciality or problem price is set)",
  "consult.accept_timeout_min": "Refund if no doctor accepts within",
  "consult.doctor_share_pct": "Doctor's share of the price",
  "opinion.enabled": "Written second opinions",
  "opinion.doctor_share_pct": "Doctor's share of a second-opinion price",
  "opinion.reply_hours": "Refund if the doctor hasn't replied within",
  "careplan.enabled": "Patient care plans",
  "careplan.doctor_payout_paise": "Doctor payout per covered consult (from the plan pool)",
  "referral.enabled": "Refer and earn",
  "referral.credit_paise": "Referral credit for each side",
  "referral.expiry_days": "Referral credit expires after",
  "offers.combine_coupon_credit": "Credit with a coupon on one order",
  "points.enabled": "Care points for patients",
  "points.per_visit": "Points for a completed visit",
  "points.redeem_points": "Points needed for a reward",
  "points.redeem_value_paise": "Reward value (one-time code)",
  "sms.app_link_template_id": "DLT template id for \"Send me the app\" SMS (blank hides the form)",
  "labs.enabled": "Patient lab tests",
  "labs.booking_days": "Collection and lab-visit slots open",
  "reach.enabled": "Sponsored listings",
  "reach.slots_per_page": "Sponsored cards on one results page",
  "wellness.enabled": "Wellness reminders (water, movement, checkup)",
  "activity.enabled": "Health tracker",
  "activity.target_needs_plan": "Health tracker: targets need a care plan",
  "activity.phone_sync": "Health tracker: phone sync",
  "activity.points": "Health tracker: care points",
  "activity.workout_types": "Health tracker: workouts to choose from",
  "tourism.enabled": "Medical tourism",
  "tourism.pilot_cities": "Medical tourism: cities open for new requests",
  "tourism.max_open_cases": "Medical tourism: most open trips at a time",
  "tourism.partner_travel_agent": "Travel partners: travel agents",
  "tourism.partner_hotel": "Travel partners: hotels and guest houses",
  "tourism.partner_transport": "Travel partners: transport",
  "tourism.partner_local_helper": "Travel partners: local helpers",
  "tourism.partner_interpreter": "Travel partners: interpreters",
  "tourism.fee_amount": "Coordination fee: amount in rupees",
  "tourism.fee_gst_rate": "Coordination fee: GST rate",
  "tourism.fee_gst_included": "Coordination fee: the amount already includes GST",
  "tourism.fee_refund_new": "Coordination fee: percent paid back before a coordinator starts",
  "tourism.fee_refund_planning": "Coordination fee: percent paid back before the plan is confirmed",
  "tourism.fee_refund_confirmed": "Coordination fee: percent paid back after the plan is confirmed",
  "community.questions_enabled": "Public health questions",
  "community.questions_daily_limit": "Questions a patient can ask per day",
  "community.digest_enabled": "Monthly patient digest",
  "community.digest_day": "Send the digest on (IST, from 9 am)",
  "site.header_icons": "Icons in the top menu",
  "analytics.ga4_measurement_id": "Google Analytics 4 measurement ID",
  "analytics.meta_pixel_id": "Meta Pixel ID",
  "analytics.first_party": "Count visitors for Admin → Analytics (no cookies, nothing sent to others)",
  "analytics.respect_dnt": "Skip visitors whose browser asks not to be tracked",
  "alerts.email": "Send alerts by email",
  "alerts.recipients": "Email alerts to",
  "alerts.whatsapp": "Send alerts by WhatsApp",
  "alerts.errors_per_hour": "Alert at this many errors in an hour",
  "alerts.failed_payments_per_hour": "Alert at this many failed payments in an hour",
  "analytics.retention_days": "Keep visit records for (days)",
  "analytics.weekly_digest": "Weekly email to Super Admins (Monday morning)",
  "analytics.digest_recipients": "Also send the weekly email to",
  "seo.title_template": "Page title pattern",
  "seo.default_description": "Default description",
  "seo.keywords": "Keywords",
  "seo.twitter_handle": "X (Twitter) handle",
  "seo.google_verification": "Google Search Console verification code",
  "seo.bing_verification": "Bing Webmaster verification code",
  "seo.yandex_verification": "Yandex verification code",
  "seo.noindex_site": "Hide the whole site from search engines",
  "seo.extra_disallow": "Extra paths to keep out of search (one per line)",
  "seo.indexnow_key": "IndexNow key",
  "seo.org_legal_name": "Company legal name",
  "seo.org_logo_url": "Logo for search results (square, at least 112 px)",
  "seo.org_same_as": "Official profiles (one link per line)",
  "seo.org_phone": "Public contact phone",
  "seo.org_email": "Public contact email",
  "seo.org_address": "Registered address",
  "seo.home_faq": "Home page FAQ",
  "seo.speakable": "Mark article and answer summaries for voice assistants",
  "seo.medical_review_note": "Medical disclaimer on health articles",
  "seo.ai_crawlers": "AI assistants and crawlers",
  "seo.llms_enabled": "Publish /llms.txt for AI assistants",
  "seo.llms_summary": "Summary for AI assistants",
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
  "tourism.max_open_cases": "for example 20",
  "tourism.fee_amount": "2500",
  "tourism.fee_refund_new": "0 to 100",
  "tourism.fee_refund_planning": "0 to 100",
  "tourism.fee_refund_confirmed": "0 to 100",
  "join.doctor_eyebrow": "For doctors",
  "join.doctor_headline": "Fill your calendar, *not your phone line*.",
  "join.doctor_support": "Patients find you, see your live slots and book in a minute. You get a verified profile, your own page address and reminders that cut no-shows.",
  "join.doctor_chips": "Free plan\nVerified badge\nIn clinic and video",
  "join.doctor_stats": "10 min | to set up\n₹0 | to start\n24×7 | online booking",
  "join.doctor_signup_title": "Create your doctor account",
  "join.doctor_signup_note": "About 10 minutes. Booking opens after verification.",
  "join.clinic_eyebrow": "For clinics and hospitals",
  "join.clinic_headline": "One calm system for *every doctor and branch*.",
  "join.clinic_support": "Bring your doctors, branches and front desk together. Patients book online, the OPD queue keeps moving, and you see how each day is going.",
  "join.clinic_chips": "Free plan\nSeveral branches\nStaff roles",
  "join.clinic_stats": "₹0 | to start\nAll | branches in one place\n24×7 | online booking",
  "join.clinic_signup_title": "Register your clinic",
  "join.clinic_signup_note": "Create the owner account first, then add your clinic and branches.",
  "general.play_store_url":
    "https://play.google.com/store/apps/details?id=…",
  "general.app_store_url": "https://apps.apple.com/in/app/…/id…",
  "general.android_apk_url": "https://downloads.example.com/doctorx-0.3.1.apk",
  "analytics.ga4_measurement_id": "G-AB12CD34EF",
  "analytics.meta_pixel_id": "123456789012345",
  "alerts.recipients": "ops@example.com, founders@example.com",
  "alerts.errors_per_hour": "10",
  "alerts.failed_payments_per_hour": "5",
  "analytics.retention_days": "395",
  "analytics.digest_recipients": "ops@example.com, founders@example.com",
  "payouts.schedule_note": "Paid every Monday for the week before",
  "seo.title_template": "%s · {site}",
  "seo.default_description": "Find verified doctors and clinics near you, see fees and real availability, and book in-clinic or video visits.",
  "seo.keywords": "doctor appointment, book doctor online, clinics near me, video consultation",
  "seo.twitter_handle": "@yourhandle",
  "seo.google_verification": "Content of the google-site-verification meta tag",
  "seo.bing_verification": "Content of the msvalidate.01 meta tag",
  "seo.yandex_verification": "Content of the yandex-verification meta tag",
  "seo.extra_disallow": "/campaign-test/\n/old-offers",
  "seo.indexnow_key": "Created for you on the first IndexNow submit",
  "seo.org_legal_name": "Your registered company name",
  "seo.org_logo_url": "https://example.com/logo-512.png",
  "seo.org_same_as": "https://www.linkedin.com/company/…\nhttps://x.com/…\nhttps://www.facebook.com/…",
  "seo.org_phone": "+91 80 1234 5678",
  "seo.org_email": "care@example.com",
  "seo.org_address": "Floor, building, street, city, PIN",
  "seo.home_faq": "Q: Is booking a doctor free?\nA: Yes. Patients pay only the doctor's fee shown before booking.\n\nQ: Are the doctors verified?\nA: Every doctor's registration and documents are checked before the profile goes live.",
  "seo.medical_review_note": "This article is for general information and is not a substitute for advice from your doctor.",
  "seo.llms_summary": "One or two plain sentences on what the site does and for whom.",
  "ai.openai_base_url": "https://api.openai.com/v1",
  "ai.openai_model": "gpt-4o-mini",
  "storage.s3_bucket": "docbook-health-records",
  "storage.s3_endpoint": "Leave empty for AWS S3",
  "storage.reports_folder": "reports",
  "storage.prescriptions_folder": "prescriptions",
  "storage.other_folder": "records",
};

/** Settings edited in a multi-line box. */
export const SETTINGS_MULTILINE_KEYS = new Set([
  "join.doctor_support",
  "join.doctor_chips",
  "join.doctor_stats",
  "join.clinic_support",
  "join.clinic_chips",
  "join.clinic_stats",
  "seo.default_description",
  "seo.extra_disallow",
  "seo.org_same_as",
  "seo.org_address",
  "seo.home_faq",
  "seo.medical_review_note",
  "seo.llms_summary",
]);

/** A line of help under a field. */
export const SETTINGS_FIELD_HINTS: Record<string, string> = {
  "join.doctor_headline": "Put * around the words to colour, like *not your phone line*. Leave empty to keep the built-in text.",
  "join.doctor_stats": "Up to 3. Only use figures that are true for every new sign-up.",
  "join.doctor_chips": "Up to 5 short points, shown with a tick.",
  "join.clinic_headline": "Put * around the words to colour, like *not your phone line*. Leave empty to keep the built-in text.",
  "join.clinic_stats": "Up to 3. Only use figures that are true for every new sign-up.",
  "join.clinic_chips": "Up to 5 short points, shown with a tick.",
  "sms.brand_name": "Blank keeps \"Docbook\", the wording SMS were first sent with. Change it to DoctorX only after your SMS operator approves templates with the new name, or login codes may be blocked.",
  "tourism.pilot_cities": "Choose none to open every city. Trips that exist carry on. Patients can always say they are not sure yet. The list has the cities with a verified doctor or clinic.",
  "tourism.max_open_cases": "New requests stop at this number until a trip is closed or cancelled. Leave it blank for no limit; 0 stops new requests. Trips that exist carry on.",
  "activity.enabled": "Shows the Activity page to patients on the website and in the app. Turning it off hides the page and keeps what people saved.",
  "activity.target_needs_plan": "Whether a doctor can set an activity target only for a patient who has a care plan. Sharing the weekly summary is always free.",
  "activity.phone_sync": "Patients can let the mobile app read steps, workouts, heart rate and sleep from their phone. Needs the health tracker on and an app build with phone sync. Turn it on after the app stores have approved the health permissions.",
  "activity.workout_types": "Names with commas between them, like Walk, Run, Yoga. Leave empty for the built-in list: Walk, Run, Cycle, Yoga, Gym, Swim, Dance, Sport.",
  "tourism.enabled": "Turning it on shows patients the travel for care page and opens the coordinator desk. Patients can then share chosen health records with a verified doctor, or with all verified doctors of a clinic, for up to 180 days; coordinators and admins cannot open them. Coordinators can write requests to verified doctors, clinics and partner labs; nothing is sent until the patient agrees, and providers answer with an estimate the patient can compare and choose. Patients then book on the normal pages and pay the provider as usual. Travel businesses can apply, and you approve them under Travel partners; uploaded proof documents are not scanned for viruses. Coordinators can write to approved partners; nothing is sent until the patient agrees, and patients choose a quote and pay the partner directly. Each trip has a plan with dates and times. Turning it off closes the shared files and hides requests, estimates, quotes and trip plans at once; bookings are not affected, and patients can still see and stop their record sharing. Patients are asked for a DoctorX coordination fee only after you fill in the fee settings below. Keep it off until your coordinators are ready.",
  "tourism.partner_travel_agent": "Works only while medical tourism is on. Closing it stops new applications; approved partners keep working until you suspend them.",
  "tourism.partner_hotel": "Works only while medical tourism is on. Closing it stops new applications; approved partners keep working until you suspend them.",
  "tourism.partner_transport": "Works only while medical tourism is on. Closing it stops new applications; approved partners keep working until you suspend them.",
  "tourism.partner_local_helper": "Works only while medical tourism is on. Closing it stops new applications; approved partners keep working until you suspend them.",
  "tourism.partner_interpreter": "Works only while medical tourism is on. Closing it stops new applications; approved partners keep working until you suspend them.",
  "tourism.fee_amount": "Blank: patients are never asked to pay. The fee is asked only once this, the GST rate and all three percentages are filled in. Paying is the patient's choice and never holds up a trip. A change is for new payments only; a patient who has paid keeps the terms they agreed to.",
  "tourism.fee_gst_rate": "Until you choose a rate nobody is charged. 0% is a choice too. Ask your accountant which rate applies.",
  "tourism.fee_gst_included": "The patient sees the total and the GST before they pay.",
  "tourism.fee_refund_new": "Whole number, 0 to 100. Sent back automatically when the patient cancels before a coordinator has started. When your team cancels, the patient always gets everything back.",
  "tourism.fee_refund_planning": "Whole number, 0 to 100. From the moment a coordinator starts until the plan is confirmed.",
  "tourism.fee_refund_confirmed": "Whole number, 0 to 100. Nothing is paid back once a trip is closed as finished.",
  "analytics.weekly_digest": "Visitors, bookings, revenue and sign-ups for the week, plus alerts such as searches with no results and doctors who cannot be booked.",
  "alerts.recipients": "Comma separated email addresses. Leave empty to email every Super Admin.",
  "alerts.whatsapp": "Needs WhatsApp to be set up and the site alert template approved (Admin → WhatsApp).",
  "alerts.errors_per_hour": "Default 10. The hour must also have three times more errors than usual.",
  "alerts.failed_payments_per_hour": "Default 5. Only when more payments failed than went through.",
  "analytics.digest_recipients": "Comma separated email addresses, in addition to every Super Admin.",
  "payments.invoice_seller_name": "Your registered company name, printed on invoices. While this is blank, invoices may show only the product name. An invoice PDF is made the first time it is opened and does not change after that.",
  "payments.invoice_seller_gstin": "Printed on invoices and sent with GST e-invoices.",
  "payouts.schedule_note": "Shown on the doctor earnings and clinic payouts pages. Plain words, one line.",
  "seo.title_template": "%s is the page title and {site} the site name. Leave empty for \"Page — Site\".",
  "seo.default_description": "50 to 170 characters. Used where a page has no description of its own.",
  "seo.keywords": "Comma separated. Search engines barely use them; they help some AI tools and site search.",
  "seo.indexnow_key": "Engines read it at /indexnow-key.txt. Use \"Send pages to IndexNow\" below after big changes.",
  "seo.org_same_as": "LinkedIn, X, Facebook, Instagram, YouTube, Wikipedia or Wikidata pages that belong to the company.",
  "seo.home_faq": "Write each pair as \"Q: …\" then \"A: …\", separated by an empty line (up to 20). Added to the home page FAQ markup and to /llms.txt.",
  "seo.ai_crawlers": "Bots of ChatGPT, Claude, Perplexity, Gemini and others. Blocking them stops the site being recommended in AI answers.",
  "seo.llms_summary": "The first lines AI assistants read about the site. Plain facts, no slogans.",
};

export const FORM_SECTIONS = new Set([
  "general",
  "email",
  "sms",
  "whatsapp",
  "payments",
  "consult",
  "offers",
  "labs",
  "community",
  "alerts",
  "analytics",
  "seo",
  "ai",
  "storage",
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
