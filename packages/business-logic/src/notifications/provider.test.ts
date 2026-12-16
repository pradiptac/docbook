import { describe, expect, it } from "vitest";
import {
  createConsoleEmailProvider,
  createResendEmailProvider,
  type EmailMessage,
} from "./provider";

describe("email provider", () => {
  it("console provider records messages in sink", async () => {
    const sink: EmailMessage[] = [];
    const provider = createConsoleEmailProvider(sink);
    const result = await provider.send({
      to: "patient@example.com",
      subject: "Hello",
      text: "Body",
    });
    expect(provider.name).toBe("console");
    expect(result.messageId).toMatch(/^console_/);
    expect(sink).toHaveLength(1);
    expect(sink[0]?.to).toBe("patient@example.com");
  });

  it("resend provider posts to API", async () => {
    const originalFetch = globalThis.fetch;
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    globalThis.fetch = (async (url, init) => {
      calls.push({ url: String(url), init });
      return new Response(JSON.stringify({ id: "email_test_1" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    try {
      const provider = createResendEmailProvider({
        apiKey: "re_test",
        from: "Docbook <noreply@example.com>",
      });
      const result = await provider.send({
        to: "patient@example.com",
        subject: "Confirmed",
        text: "You are booked",
        html: "<p>You are booked</p>",
      });
      expect(result.provider).toBe("resend");
      expect(result.messageId).toBe("email_test_1");
      expect(calls).toHaveLength(1);
      expect(calls[0]?.url).toBe("https://api.resend.com/emails");
      const body = JSON.parse(String(calls[0]?.init?.body));
      expect(body.to).toEqual(["patient@example.com"]);
      expect(body.from).toBe("Docbook <noreply@example.com>");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
