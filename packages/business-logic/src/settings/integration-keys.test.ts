import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@docbook/database";
import { getEmailProvider } from "../notifications/provider";
import { getSmsProvider } from "../notifications/sms-provider";
import { getDltProvider } from "../dlt/provider";
import {
  checkoutPublicKey,
  getPaymentProvider,
  getPaymentsAvailability,
  razorpayWebhookSignature,
} from "../payments/provider";
import { encryptWebhookSecret } from "../webhooks/crypto";
import { setSettingsRedisForTests } from "./invalidation";
import {
  ensureIntegrationKeys,
  getIntegration,
  getIntegrationStatus,
  getMessageChannel,
  getTwilioAuthToken,
  resetIntegrationKeysForTests,
  startIntegrationKeys,
} from "./integration-keys";
import { getSettingsView, saveSettings, testSettingsCategory } from "./service";

const ENV = [
  "RAZORPAY_KEY_ID",
  "RAZORPAY_KEY_SECRET",
  "RAZORPAY_WEBHOOK_SECRET",
  "RESEND_API_KEY",
  "EMAIL_FROM",
  "TWILIO_ACCOUNT_SID",
  "TWILIO_AUTH_TOKEN",
  "TWILIO_FROM",
  "TWILIO_WHATSAPP_FROM",
  "SMS_CHANNEL",
  "DLT_ENTITY_ID",
  "DLT_API_KEY",
  "DLT_BASE_URL",
  "PLATFORM_FEE_BPS",
];

type Row = {
  id: string;
  key: string;
  category: string;
  value: string | null;
  secretValue: string | null;
  isSecret: boolean;
};

function store() {
  const rows = new Map<string, Row>();
  let down = false;
  const db = {
    systemSetting: {
      findUnique: async ({ where }: { where: { key: string } }) =>
        rows.get(where.key) ?? null,
      findMany: async ({
        where,
      }: {
        where: { key?: { in: string[] }; category?: string };
      }) => {
        if (down) throw new Error("database down");
        return [...rows.values()].filter((r) =>
          where.key
            ? where.key.in.includes(r.key)
            : r.category === where.category,
        );
      },
      upsert: async ({
        where,
        create,
      }: {
        where: { key: string };
        create: Omit<Row, "id">;
      }) => {
        const row = { ...create, id: where.key };
        rows.set(where.key, row);
        return row;
      },
    },
    auditLog: { create: async () => ({}) },
    $transaction: async (fn: (tx: unknown) => unknown) => fn(db),
  } as unknown as PrismaClient;
  const plain = (key: string, value: string) =>
    rows.set(key, {
      id: key,
      key,
      category: key.split(".")[0]!,
      value,
      secretValue: null,
      isSecret: false,
    });
  const secret = (key: string, value: string) =>
    rows.set(key, {
      id: key,
      key,
      category: key.split(".")[0]!,
      value: null,
      secretValue: encryptWebhookSecret(value),
      isSecret: true,
    });
  return { db, rows, plain, secret, setDown: (v: boolean) => (down = v) };
}

function saveRazorpay(s: ReturnType<typeof store>) {
  s.plain("payments.razorpay_key_id", "rzp_saved_id");
  s.secret("payments.razorpay_key_secret", "saved_secret_value");
  s.secret("payments.razorpay_webhook_secret", "saved_webhook_value");
}

function serverRazorpay() {
  vi.stubEnv("RAZORPAY_KEY_ID", "rzp_server_id");
  vi.stubEnv("RAZORPAY_KEY_SECRET", "server_secret_value");
  vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "server_webhook_value");
}

describe("integration keys", () => {
  const logs: string[] = [];
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    for (const name of ENV) vi.stubEnv(name, "");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DOCBOOK_DATA_KEY", "test-data-key-for-integration-keys");
    setSettingsRedisForTests({ publisher: () => null, subscriber: () => null });
    resetIntegrationKeysForTests();
    logs.length = 0;
    for (const level of ["log", "info", "warn", "error"] as const) {
      vi.spyOn(console, level).mockImplementation(
        (...a) => void logs.push(a.join(" ")),
      );
    }
    fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ id: "x1", sid: "SM1" }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    resetIntegrationKeysForTests();
    setSettingsRedisForTests(null);
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("uses a complete server set even when another set is saved", async () => {
    const s = store();
    saveRazorpay(s);
    serverRazorpay();
    await startIntegrationKeys(s.db);
    expect(getIntegration("razorpay")).toEqual({
      source: "server",
      values: {
        keyId: "rzp_server_id",
        keySecret: "server_secret_value",
        webhookSecret: "server_webhook_value",
      },
    });
    const status = await getIntegrationStatus(s.db, "razorpay");
    expect(status.source).toBe("server");
    expect(status.unusedKeys).toHaveLength(3);
  });

  it("uses the saved set when the server has none, for orders, checkout key and webhooks", async () => {
    const s = store();
    saveRazorpay(s);
    await startIntegrationKeys(s.db);
    expect(getPaymentsAvailability()).toMatchObject({
      available: true,
      provider: "razorpay",
      publicKey: "rzp_saved_id",
    });
    const provider = getPaymentProvider();
    expect(provider.name).toBe("razorpay");
    expect(checkoutPublicKey(provider)).toBe("rzp_saved_id");
    const body = '{"event":"payment.captured"}';
    expect(
      provider.verifyWebhookSignature(
        body,
        razorpayWebhookSignature(body, "saved_webhook_value"),
      ),
    ).toBe(true);
    expect(
      provider.verifyWebhookSignature(
        body,
        razorpayWebhookSignature(body, "sandbox_whsec"),
      ),
    ).toBe(false);
    await provider.createOrder({
      amountPaise: 100,
      currency: "INR",
      receipt: "r",
    });
    const auth = new Headers(fetchMock.mock.calls[0]![1].headers).get(
      "authorization",
    )!;
    expect(Buffer.from(auth.replace("Basic ", ""), "base64").toString()).toBe(
      "rzp_saved_id:saved_secret_value",
    );
  });

  it("never completes one set with keys from the other", async () => {
    const s = store();
    s.secret("payments.razorpay_key_secret", "saved_secret_value");
    s.secret("payments.razorpay_webhook_secret", "saved_webhook_value");
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_server_id");
    await startIntegrationKeys(s.db);
    expect(getIntegration("razorpay")).toEqual({ source: "none", values: {} });
    expect(getPaymentsAvailability().available).toBe(false);
    expect(() => getPaymentProvider()).toThrow(/temporarily unavailable/);
    // A part of a set on the server does not spoil a complete saved one.
    s.plain("payments.razorpay_key_id", "rzp_saved_id");
    await startIntegrationKeys(s.db);
    expect(getIntegration("razorpay").values.keyId).toBe("rzp_saved_id");
  });

  it("is not available, and never a sandbox, before the keys are read on a live site", async () => {
    const s = store();
    saveRazorpay(s);
    s.setDown(true);
    expect(getPaymentsAvailability()).toMatchObject({
      available: false,
      provider: null,
    });
    await startIntegrationKeys(s.db);
    expect(getIntegration("razorpay").source).toBe("unknown");
    expect(getPaymentsAvailability()).toMatchObject({
      available: false,
      provider: null,
    });
    expect(() => getPaymentProvider()).toThrow(/temporarily unavailable/);
    s.setDown(false);
    await ensureIntegrationKeys();
    expect(getPaymentProvider().name).toBe("razorpay");
  });

  it("keeps the last keys while the database is down", async () => {
    const s = store();
    saveRazorpay(s);
    await startIntegrationKeys(s.db);
    s.setDown(true);
    await startIntegrationKeys(s.db);
    expect(getPaymentProvider().publicKey).toBe("rzp_saved_id");
  });

  it("applies a change without a restart, and refuses the old account's webhooks after it", async () => {
    const s = store();
    saveRazorpay(s);
    await startIntegrationKeys(s.db);
    const save = (key: string, v: string, isSecret: boolean) => ({
      category: "payments",
      key,
      isSecret,
      actorId: "admin",
      ...(isSecret ? { secretValue: v } : { value: v }),
    });
    await saveSettings(s.db, [
      save("payments.razorpay_key_id", "rzp_new_id", false),
      save("payments.razorpay_key_secret", "new_secret_value", true),
      save("payments.razorpay_webhook_secret", "new_webhook_value", true),
    ]);
    const provider = getPaymentProvider();
    expect(provider.publicKey).toBe("rzp_new_id");
    expect(
      provider.verifyWebhookSignature(
        "{}",
        razorpayWebhookSignature("{}", "saved_webhook_value"),
      ),
    ).toBe(false);
    expect(
      provider.verifyWebhookSignature(
        "{}",
        razorpayWebhookSignature("{}", "new_webhook_value"),
      ),
    ).toBe(true);
  });

  it("does not let a slow older read replace a newer one", async () => {
    const s = store();
    saveRazorpay(s);
    const real = s.db.systemSetting.findMany.bind(s.db.systemSetting);
    let release = () => {};
    const old = await (real as unknown as (a: unknown) => Promise<unknown>)({
      where: { category: "payments" },
    });
    (s.db.systemSetting as unknown as { findMany: unknown }).findMany = () =>
      new Promise((r) => {
        release = () => r(old);
      });
    const slow = startIntegrationKeys(s.db);
    (s.db.systemSetting as unknown as { findMany: unknown }).findMany = real;
    s.plain("payments.razorpay_key_id", "rzp_new_id");
    await startIntegrationKeys(s.db);
    release();
    await slow;
    expect(getIntegration("razorpay").values.keyId).toBe("rzp_new_id");
  });

  it("sends email with the saved key, address and Reply-To", async () => {
    const s = store();
    s.secret("email.resend_api_key", "re_saved_key");
    vi.stubEnv("EMAIL_FROM", "DoctorX <noreply@docbook.local>"); // docker default, without a key
    await startIntegrationKeys(s.db);
    expect(getEmailProvider().name).toBe("console"); // no saved From address
    s.plain("email.from", "Care <care@example.com>");
    s.plain("email.reply_to", "help@example.com");
    await startIntegrationKeys(s.db);
    await getEmailProvider().send({
      to: "a@example.com",
      subject: "s",
      text: "t",
    });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers.Authorization).toBe("Bearer re_saved_key");
    expect(JSON.parse(init.body)).toMatchObject({
      from: "Care <care@example.com>",
      reply_to: "help@example.com",
    });
    s.plain("email.reply_to", "not an address");
    await startIntegrationKeys(s.db);
    await getEmailProvider().send({
      to: "a@example.com",
      subject: "s",
      text: "t",
    });
    expect(JSON.parse(fetchMock.mock.calls[1]![1].body)).not.toHaveProperty(
      "reply_to",
    );
  });

  it("holds an email back with an error, not a silent drop, while the keys are unknown", async () => {
    const s = store();
    s.setDown(true);
    await startIntegrationKeys(s.db);
    const provider = getEmailProvider();
    await expect(
      provider.send({ to: "a@example.com", subject: "s", text: "t" }),
    ).rejects.toThrow(/could not be read/);
    s.setDown(false);
    s.secret("email.resend_api_key", "re_saved_key");
    s.plain("email.from", "care@example.com");
    await provider.send({ to: "a@example.com", subject: "s", text: "t" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("keeps the Twilio sender and channel with the account in use", async () => {
    const s = store();
    s.secret("sms.twilio_account_sid", "ACsaved");
    s.secret("sms.twilio_auth_token", "saved_token");
    s.plain("sms.twilio_from", "+1555");
    s.plain("whatsapp.channel", "whatsapp");
    await startIntegrationKeys(s.db);
    expect(getSmsProvider().name).toBe("twilio");
    expect(getMessageChannel()).toBe("whatsapp");
    expect(getTwilioAuthToken()).toBe("saved_token");
    vi.stubEnv("TWILIO_ACCOUNT_SID", "ACserver");
    vi.stubEnv("TWILIO_AUTH_TOKEN", "server_token");
    vi.stubEnv("TWILIO_FROM", "+1999");
    expect(getMessageChannel()).toBe("sms");
    expect(getTwilioAuthToken()).toBe("server_token");
  });

  it("does not use saved DLT keys without the operator address", async () => {
    const s = store();
    s.plain("sms.dlt_entity_id", "ent");
    s.secret("sms.dlt_api_key", "dlt_saved_key");
    await startIntegrationKeys(s.db);
    expect(getDltProvider().name).not.toBe("dlt-operator");
    expect((await getIntegrationStatus(s.db, "dlt")).message).toContain(
      "DLT_BASE_URL",
    );
    vi.stubEnv("DLT_BASE_URL", "https://dlt.example.com");
    expect(getDltProvider().name).toBe("dlt-operator");
  });

  it("tells the truth in the settings page and test, without any secret", async () => {
    const s = store();
    saveRazorpay(s);
    s.plain("payments.platform_fee_bps", "500");
    await startIntegrationKeys(s.db);
    let view = await getSettingsView(s.db, "payments");
    expect(view.integrations[0]).toMatchObject({
      source: "settings",
      unusedKeys: [],
    });
    expect(
      view.fields.find((f) => f.key === "payments.platform_fee_bps")?.unused,
    ).toContain("PLATFORM_FEE_BPS");
    expect(await testSettingsCategory(s.db, "payments")).toMatchObject({
      ok: true,
    });
    serverRazorpay();
    view = await getSettingsView(s.db, "payments");
    expect(
      view.fields.find((f) => f.key === "payments.razorpay_key_secret")?.unused,
    ).toContain("server's keys");
    const out = JSON.stringify([
      view,
      await testSettingsCategory(s.db, "payments"),
      await testSettingsCategory(s.db, "email"),
    ]);
    for (const secret of [
      "saved_secret_value",
      "saved_webhook_value",
      "server_secret_value",
      "server_webhook_value",
    ]) {
      expect(out).not.toContain(secret);
      expect(logs.join("\n")).not.toContain(secret);
    }
    expect(await testSettingsCategory(s.db, "email")).toMatchObject({
      ok: false,
    });
  });

  it("asks to enter a secret again when it cannot be read", async () => {
    const s = store();
    saveRazorpay(s);
    s.rows.get("payments.razorpay_key_secret")!.secretValue = "aa:bb:cc";
    await startIntegrationKeys(s.db);
    expect(getIntegration("razorpay").source).toBe("none");
    expect((await getIntegrationStatus(s.db, "razorpay")).message).toMatch(
      /key secret could not be read/,
    );
  });
});
