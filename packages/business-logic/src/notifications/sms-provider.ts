import { ensureIntegrationKeys, getIntegration, integrationKeysStarted } from "../settings/integration-keys";

export type SmsMessage = {
  to: string;
  body: string;
  channel?: "sms" | "whatsapp";
  /** DLT-registered template id (India). Logged by the console provider. */
  dltTemplateId?: string | null;
};

export type SmsSendResult = {
  provider: string;
  messageId: string;
  channel: "sms" | "whatsapp";
};

export type SmsProvider = {
  name: string;
  send(message: SmsMessage): Promise<SmsSendResult>;
};

export function createConsoleSmsProvider(sink?: SmsMessage[]): SmsProvider {
  return {
    name: "console",
    async send(message) {
      sink?.push(message);
      const messageId = `console_sms_${Date.now()}`;
      const channel = message.channel ?? "sms";
      // In production this fallback means SMS is not set up: never write the
      // message (it may hold a sign-in code) or the full number to the logs.
      const prod = process.env.NODE_ENV === "production";
      const to = prod ? `…${message.to.slice(-4)}` : message.to;
      const body = prod ? "[redacted: configure TWILIO_* to deliver SMS]" : JSON.stringify(message.body);
      const tpl = message.dltTemplateId ? ` dlt=${message.dltTemplateId}` : "";
      console.info(`[docbook:${channel}:${messageId}] to=${to}${tpl} body=${body}`);
      return { provider: "console", messageId, channel };
    },
  };
}

/**
 * Twilio REST send, when the account SID, auth token and sender are all set (server or Settings).
 * WhatsApp uses `whatsapp:+E164` style addresses when channel=whatsapp.
 */
export function createTwilioSmsProvider(input: {
  accountSid: string;
  authToken: string;
  from: string;
  whatsappFrom?: string;
}): SmsProvider {
  return {
    name: "twilio",
    async send(message) {
      const channel = message.channel ?? "sms";
      const from =
        channel === "whatsapp"
          ? input.whatsappFrom || `whatsapp:${input.from}`
          : input.from;
      const to =
        channel === "whatsapp" && !message.to.startsWith("whatsapp:")
          ? `whatsapp:${message.to}`
          : message.to;

      const auth = Buffer.from(
        `${input.accountSid}:${input.authToken}`,
      ).toString("base64");
      const body = new URLSearchParams({
        To: to,
        From: from,
        Body: message.body,
      });
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${input.accountSid}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body,
        },
      );
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(
          `Twilio send failed (${res.status}): ${text.slice(0, 200)}`,
        );
      }
      const json = (await res.json().catch(() => null)) as {
        sid?: string;
      } | null;
      return {
        provider: "twilio",
        messageId: json?.sid ?? `twilio_${Date.now()}`,
        channel,
      };
    },
  };
}

export function getSmsProvider(): SmsProvider {
  const { source, values } = getIntegration("twilio");
  const { accountSid, authToken, from, whatsappFrom } = values;
  if (accountSid && authToken && from) {
    return createTwilioSmsProvider({ accountSid, authToken, from, whatsappFrom });
  }
  if (source === "unknown" && integrationKeysStarted()) return whenKeysAreRead;
  return createConsoleSmsProvider();
}

/** The saved keys are still being read: wait for them instead of dropping the message. */
const whenKeysAreRead: SmsProvider = {
  name: "twilio",
  async send(message) {
    await ensureIntegrationKeys();
    if (getIntegration("twilio").source === "unknown") throw new Error("SMS settings could not be read.");
    return getSmsProvider().send(message);
  },
};
