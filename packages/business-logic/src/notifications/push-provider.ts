export type PushMessage = {
  to: string;
  title: string;
  body: string;
  data?: Record<string, string>;
};

export type PushSendResult = {
  provider: string;
  ticketId: string;
};

export type PushProvider = {
  name: string;
  send(messages: PushMessage[]): Promise<PushSendResult[]>;
};

export function createConsolePushProvider(sink?: PushMessage[]): PushProvider {
  return {
    name: "console",
    async send(messages) {
      sink?.push(...messages);
      return messages.map((m, i) => {
        const ticketId = `console_push_${Date.now()}_${i}`;
        console.info(
          `[docbook:push:${ticketId}] to=${m.to.slice(0, 24)}… title=${JSON.stringify(m.title)}`,
        );
        return { provider: "console", ticketId };
      });
    },
  };
}

/** Expo Push API — https://docs.expo.dev/push-notifications/sending-notifications/ */
export function createExpoPushProvider(): PushProvider {
  return {
    name: "expo",
    async send(messages) {
      if (messages.length === 0) return [];
      const res = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Accept-Encoding": "gzip, deflate",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          messages.map((m) => ({
            to: m.to,
            title: m.title,
            body: m.body,
            data: m.data,
            sound: "default",
          })),
        ),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(
          `Expo push failed (${res.status}): ${text.slice(0, 200)}`,
        );
      }
      const json = (await res.json().catch(() => null)) as {
        data?: Array<{ id?: string; status?: string; message?: string }>;
      } | null;
      const tickets = json?.data ?? [];
      return messages.map((_, i) => ({
        provider: "expo",
        ticketId: tickets[i]?.id ?? `expo_${Date.now()}_${i}`,
      }));
    },
  };
}

export function getPushProvider(): PushProvider {
  const mode = process.env.PUSH_PROVIDER?.trim().toLowerCase();
  if (mode === "console") return createConsolePushProvider();
  // Default to Expo HTTP API (works with Expo push tokens ExponentPushToken[...]).
  // Set PUSH_PROVIDER=console to force local logging.
  if (mode === "expo" || !mode) {
    if (process.env.NODE_ENV === "test") return createConsolePushProvider();
    return createExpoPushProvider();
  }
  return createConsolePushProvider();
}
