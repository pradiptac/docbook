import { describe, expect, it, vi } from "vitest";
import { processPaymentWebhook } from "./service";
import { createSandboxProvider } from "./provider";

describe("processPaymentWebhook hardening (D-046)", () => {
  const provider = createSandboxProvider("unit_whsec");

  it("does not touch the database for unsigned or anon event ids", async () => {
    const create = vi.fn();
    const db = { webhookEvent: { create } } as never;
    const rawBody = JSON.stringify({ id: "evt_1", event: "payment.captured" });

    const unsigned = await processPaymentWebhook(
      db,
      {
        provider: "sandbox",
        eventId: "evt_1",
        eventType: "payment.captured",
        rawBody,
        signature: null,
        payload: {},
      },
      provider,
    );
    expect(unsigned.status).toBe("FAILED");
    expect(unsigned.webhookEventId).toBeNull();
    expect(create).not.toHaveBeenCalled();

    const anon = await processPaymentWebhook(
      db,
      {
        provider: "sandbox",
        eventId: "anon_123",
        eventType: "payment.captured",
        rawBody,
        signature: "deadbeef",
        payload: {},
      },
      provider,
    );
    expect(anon.status).toBe("FAILED");
    expect(anon.reason).toMatch(/event id/i);
    expect(create).not.toHaveBeenCalled();
  });

  it("does not insert ledger rows for invalid signatures", async () => {
    const create = vi.fn();
    const db = { webhookEvent: { create } } as never;
    const rawBody = JSON.stringify({ id: "evt_2", event: "payment.captured" });

    const bad = await processPaymentWebhook(
      db,
      {
        provider: "sandbox",
        eventId: "evt_stable_abcd",
        eventType: "payment.captured",
        rawBody,
        signature: "not-the-hmac",
        payload: {},
      },
      provider,
    );
    expect(bad.status).toBe("FAILED");
    expect(bad.reason).toMatch(/signature/i);
    expect(create).not.toHaveBeenCalled();
  });
});
