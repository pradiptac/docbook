export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  /** Extra headers, e.g. List-Unsubscribe for newsletters. */
  headers?: Record<string, string>;
};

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
}): EmailProvider {
  return {
    name: "resend",
    async send(message) {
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

export function getEmailProvider(): EmailProvider {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.EMAIL_FROM?.trim() || "Docbook <noreply@docbook.local>";
  if (apiKey) {
    return createResendEmailProvider({ apiKey, from });
  }
  return createConsoleEmailProvider();
}
