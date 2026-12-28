import {
  ensureIntegrationKeys,
  getIntegration,
  getSavedIntegrationSetting,
  integrationKeysStarted,
} from "../settings/integration-keys";

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  /** Extra headers, e.g. List-Unsubscribe for newsletters. */
  headers?: Record<string, string>;
};

/** A plain address, or `Name <address>`. */
export const EMAIL_ADDRESS_RE = /^(?:[^<>\r\n]*<[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>|[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+)$/;

export type EmailSendResult = {
  provider: string;
  messageId: string;
};

export type EmailProvider = {
  name: string;
  send(message: EmailMessage): Promise<EmailSendResult>;
};

/** In-memory / console provider for local + CI. Captures sent messages when `sink` is provided. */
export function createConsoleEmailProvider(
  sink?: EmailMessage[],
): EmailProvider {
  return {
    name: "console",
    async send(message) {
      sink?.push(message);
      const messageId = `console_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      console.info(
        `[docbook:email:${messageId}] to=${message.to} subject=${JSON.stringify(message.subject)}`,
      );
      return { provider: "console", messageId };
    },
  };
}

/**
 * Optional Resend HTTP delivery when `RESEND_API_KEY` is set.
 * Falls back to console if the API call fails at construction time only —
 * send() throws on HTTP errors so callers can audit failures.
 */
export function createResendEmailProvider(input: {
  apiKey: string;
  from: string;
  /** Where answers go. Read at send time so a change in Settings applies at once. */
  replyTo?: () => string | null;
}): EmailProvider {
  return {
    name: "resend",
    async send(message) {
      const replyTo = input.replyTo?.();
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${input.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: input.from,
          to: [message.to],
          subject: message.subject,
          text: message.text,
          html: message.html,
          ...(replyTo ? { reply_to: replyTo } : {}),
          ...(message.headers ? { headers: message.headers } : {}),
        }),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(
          `Resend send failed (${res.status}): ${body.slice(0, 200)}`,
        );
      }
      const json = (await res.json().catch(() => null)) as { id?: string } | null;
      return {
        provider: "resend",
        messageId: json?.id ?? `resend_${Date.now()}`,
      };
    },
  };
}

/** The Reply-To saved in Settings. A value that is not an address is left out, or no email would be sent. */
function savedReplyTo(): string | null {
  const value = getSavedIntegrationSetting("email.reply_to");
  return value && EMAIL_ADDRESS_RE.test(value) ? value : null;
}

export function getEmailProvider(): EmailProvider {
  const { source, values } = getIntegration("email");
  if (values.apiKey) {
    return createResendEmailProvider({
      apiKey: values.apiKey,
      from: values.from || "DoctorX <noreply@docbook.local>",
      replyTo: savedReplyTo,
    });
  }
  if (source === "unknown" && integrationKeysStarted()) return whenKeysAreRead;
  return createConsoleEmailProvider();
}

/** The saved keys are still being read: wait for them instead of dropping the email. */
const whenKeysAreRead: EmailProvider = {
  name: "resend",
  async send(message) {
    await ensureIntegrationKeys();
    if (getIntegration("email").source === "unknown") throw new Error("Email settings could not be read.");
    return getEmailProvider().send(message);
  },
};
