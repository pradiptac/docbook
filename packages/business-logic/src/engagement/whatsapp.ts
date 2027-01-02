import type { PrismaClient } from "@docbook/database";

/**
 * Outbound WhatsApp (X2), provider-agnostic and off until configured.
 *
 * WhatsApp only allows business-initiated messages through pre-approved
 * templates, so every send names a template key below. Template names (Meta)
 * or Content SIDs (Twilio) come from env, with sensible defaults for Meta.
 *
 * Env:
 *   WHATSAPP_PROVIDER=meta | twilio        (unset = off)
 *   meta:   WHATSAPP_META_TOKEN, WHATSAPP_META_PHONE_ID
 *   twilio: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM
 *   WHATSAPP_TEMPLATE_<KEY>=name-or-content-sid   (override a template)
 *   WHATSAPP_TEMPLATE_LANGS=en,hi                 (approved languages; default en)
 */

export const WHATSAPP_TEMPLATES = {
  visit_call: { name: "docbook_visit_call", params: ["patient", "token/doctor"], about: "Your turn: please go in" },
  follow_up: { name: "docbook_follow_up", params: ["doctor", "message", "link"], about: "Check-up reminder from a doctor" },
  report_ready: { name: "docbook_report_ready", params: ["test", "link"], about: "Lab report is ready" },
  announcement: { name: "docbook_announcement", params: ["from", "title", "link"], about: "Clinic/doctor announcement" },
  vaccine_due: { name: "docbook_vaccine_due", params: ["child", "vaccines", "link"], about: "Vaccination due" },
  doctor_reply: { name: "docbook_doctor_reply", params: ["doctor", "link"], about: "Doctor replied to your question" },
  feedback_request: { name: "docbook_feedback", params: ["doctor", "link"], about: "How was your visit?" },
  visit_changed: { name: "docbook_visit_changed", params: ["doctor", "new time", "link"], about: "Doctor/clinic moved your visit" },
  site_alert: { name: "docbook_site_alert", params: ["problem", "link"], about: "Super Admins: something on the site needs attention (switch on in Settings, Alerts)" },
} as const;

export type WhatsAppTemplateKey = keyof typeof WHATSAPP_TEMPLATES;

export type WhatsAppSend = {
  to: string;
  template: string;
  language: string;
  params: string[];
};

export type WhatsAppProvider = {
  name: string;
  send(message: WhatsAppSend): Promise<{ messageId: string }>;
};

/** Absolute link for messages that leave the site. */
export function appLink(path: string): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "").replace(/\/$/, "");
  return base ? `${base}${path}` : path;
}

function env(key: string) {
  return process.env[key]?.trim() || "";
}

export function templateFor(key: WhatsAppTemplateKey): string {
  return env(`WHATSAPP_TEMPLATE_${key.toUpperCase()}`) || WHATSAPP_TEMPLATES[key].name;
}

/** E.164 for Indian numbers by default: 10 digits -> +91XXXXXXXXXX. */
export function toE164(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const raw = phone.replace(/[^\d+]/g, "");
  if (/^\+\d{10,15}$/.test(raw)) return raw;
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return null;
}

function cleanParam(v: string) {
  // WhatsApp rejects newlines, tabs and 4+ spaces inside template params.
  return v.replace(/[\n\t]+/g, " ").replace(/ {4,}/g, "   ").trim().slice(0, 900) || "-";
}

export function createMetaWhatsAppProvider(input: { token: string; phoneId: string; fetchImpl?: typeof fetch }): WhatsAppProvider {
  const f = input.fetchImpl ?? fetch;
  return {
    name: "meta",
    async send(m) {
      const res = await f(`https://graph.facebook.com/v21.0/${encodeURIComponent(input.phoneId)}/messages`, {
        method: "POST",
        headers: { authorization: `Bearer ${input.token}`, "content-type": "application/json" },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: m.to.replace(/^\+/, ""),
          type: "template",
          template: {
            name: m.template,
            language: { code: m.language },
            components: m.params.length
              ? [{ type: "body", parameters: m.params.map((text) => ({ type: "text", text: cleanParam(text) })) }]
              : [],
          },
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message?: string } };
      if (!res.ok) throw new Error(body.error?.message ?? `WhatsApp send failed (${res.status})`);
      return { messageId: body.messages?.[0]?.id ?? "" };
    },
  };
}

export function createTwilioWhatsAppProvider(input: {
  accountSid: string;
  authToken: string;
  from: string;
  fetchImpl?: typeof fetch;
}): WhatsAppProvider {
  const f = input.fetchImpl ?? fetch;
  return {
    name: "twilio",
    async send(m) {
      const vars: Record<string, string> = {};
      m.params.forEach((p, i) => (vars[String(i + 1)] = cleanParam(p)));
      const form = new URLSearchParams({
        To: `whatsapp:${m.to}`,
        From: input.from.startsWith("whatsapp:") ? input.from : `whatsapp:${input.from}`,
        ContentSid: m.template,
        ContentVariables: JSON.stringify(vars),
      });
      const res = await f(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(input.accountSid)}/Messages.json`, {
        method: "POST",
        headers: {
          authorization: `Basic ${Buffer.from(`${input.accountSid}:${input.authToken}`).toString("base64")}`,
          "content-type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
      });
      const body = (await res.json().catch(() => ({}))) as { sid?: string; message?: string };
      if (!res.ok) throw new Error(body.message ?? `WhatsApp send failed (${res.status})`);
      return { messageId: body.sid ?? "" };
    },
  };
}

let override: WhatsAppProvider | null | undefined;
/** Tests: force a provider (or null for off). Pass undefined to go back to env. */
export function setWhatsAppProviderForTests(p: WhatsAppProvider | null | undefined) {
  override = p;
}

export function getWhatsAppProvider(): WhatsAppProvider | null {
  if (override !== undefined) return override;
  const kind = env("WHATSAPP_PROVIDER").toLowerCase();
  if (kind === "meta" && env("WHATSAPP_META_TOKEN") && env("WHATSAPP_META_PHONE_ID")) {
    return createMetaWhatsAppProvider({ token: env("WHATSAPP_META_TOKEN"), phoneId: env("WHATSAPP_META_PHONE_ID") });
  }
  if (kind === "twilio" && env("TWILIO_ACCOUNT_SID") && env("TWILIO_AUTH_TOKEN") && env("TWILIO_WHATSAPP_FROM")) {
    return createTwilioWhatsAppProvider({
      accountSid: env("TWILIO_ACCOUNT_SID"),
      authToken: env("TWILIO_AUTH_TOKEN"),
      from: env("TWILIO_WHATSAPP_FROM"),
    });
  }
  return null;
}

/** For the admin page: what is configured (never any secret). */
export function whatsAppStatus() {
  const provider = getWhatsAppProvider();
  const kind = env("WHATSAPP_PROVIDER").toLowerCase();
  return {
    enabled: Boolean(provider),
    provider: provider?.name ?? null,
    requested: kind || null,
    missing:
      kind === "meta"
        ? ["WHATSAPP_META_TOKEN", "WHATSAPP_META_PHONE_ID"].filter((k) => !env(k))
        : kind === "twilio"
          ? ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_WHATSAPP_FROM"].filter((k) => !env(k))
          : [],
    languages: languages(),
    templates: (Object.keys(WHATSAPP_TEMPLATES) as WhatsAppTemplateKey[]).map((key) => ({
      key,
      template: templateFor(key),
      overridden: Boolean(env(`WHATSAPP_TEMPLATE_${key.toUpperCase()}`)),
      params: [...WHATSAPP_TEMPLATES[key].params],
      about: WHATSAPP_TEMPLATES[key].about,
    })),
  };
}

function languages() {
  const list = env("WHATSAPP_TEMPLATE_LANGS")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length ? list : ["en"];
}

/**
 * Send one template message and log it. Caller has already checked the
 * user's WhatsApp opt-in and quiet hours. Never throws.
 */
export async function sendWhatsAppTemplate(
  db: PrismaClient,
  input: { userId: string; kind?: string; template: WhatsAppTemplateKey; params: string[] },
): Promise<"SENT" | "FAILED" | "SKIPPED"> {
  const provider = getWhatsAppProvider();
  if (!provider) return "SKIPPED";
  const template = templateFor(input.template);
  try {
    const user = await db.user.findUnique({ where: { id: input.userId }, select: { phone: true, preferredLocale: true } });
    const to = toE164(user?.phone);
    const langs = languages();
    const language = user?.preferredLocale && langs.includes(user.preferredLocale) ? user.preferredLocale : langs[0]!;
    const log = (status: string, extra: { providerMessageId?: string; error?: string } = {}) =>
      db.outboundMessage.create({
        data: {
          userId: input.userId,
          channel: "whatsapp",
          to: to ?? "",
          template,
          params: input.params,
          provider: provider.name,
          status,
          kind: input.kind ?? input.template,
          providerMessageId: extra.providerMessageId ?? null,
          error: extra.error?.slice(0, 500) ?? null,
        },
      });
    if (!to) {
      await log("SKIPPED", { error: "No valid mobile number" });
      return "SKIPPED";
    }
    try {
      const r = await provider.send({ to, template, language, params: input.params });
      await log("SENT", { providerMessageId: r.messageId });
      return "SENT";
    } catch (e) {
      await log("FAILED", { error: e instanceof Error ? e.message : String(e) });
      return "FAILED";
    }
  } catch {
    return "FAILED";
  }
}

export async function listOutboundMessages(db: PrismaClient, limit = 50) {
  const rows = await db.outboundMessage.findMany({ orderBy: { createdAt: "desc" }, take: Math.min(200, limit) });
  const since = new Date(Date.now() - 7 * 86_400_000);
  const grouped = await db.outboundMessage.groupBy({ by: ["status"], where: { createdAt: { gte: since } }, _count: true });
  return {
    week: Object.fromEntries(grouped.map((g) => [g.status, typeof g._count === "number" ? g._count : 0])),
    items: rows.map((r) => ({
      id: r.id,
      at: r.createdAt.toISOString(),
      // Mask the number: support needs the tail only.
      to: r.to ? `••••${r.to.slice(-4)}` : "",
      template: r.template,
      kind: r.kind,
      status: r.status,
      provider: r.provider,
      error: r.error,
    })),
  };
}
