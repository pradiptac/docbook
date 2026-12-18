import { afterEach, describe, expect, it } from "vitest";
import {
  createSandboxProvider,
  getPaymentProvider,
  razorpayWebhookSignature,
} from "./provider";

describe("payment provider", () => {
  const prev = {
    nodeEnv: process.env.NODE_ENV,
    keyId: process.env.RAZORPAY_KEY_ID,
    keySecret: process.env.RAZORPAY_KEY_SECRET,
    webhook: process.env.RAZORPAY_WEBHOOK_SECRET,
  };

  afterEach(() => {
    process.env.NODE_ENV = prev.nodeEnv;
    if (prev.keyId === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = prev.keyId;
    if (prev.keySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = prev.keySecret;
    if (prev.webhook === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
    else process.env.RAZORPAY_WEBHOOK_SECRET = prev.webhook;
  });

  it("verifies sandbox webhook signatures", async () => {
    const provider = createSandboxProvider("test_secret");
    const body = JSON.stringify({ event: "payment.captured" });
    const sig = razorpayWebhookSignature(body, "test_secret");
    expect(provider.verifyWebhookSignature(body, sig)).toBe(true);
    expect(provider.verifyWebhookSignature(body, "bad")).toBe(false);
    expect(provider.verifyWebhookSignature(body, null)).toBe(false);
  });

  it("creates sandbox orders without card data", async () => {
    const provider = createSandboxProvider();
    const order = await provider.createOrder({
      amountPaise: 50000,
      currency: "INR",
      receipt: "test_receipt",
    });
    expect(order.provider).toBe("sandbox");
    expect(order.orderId).toMatch(/^order_sandbox_/);
    expect(order.amountPaise).toBe(50000);
  });

  it("fails closed in production without Razorpay credentials", () => {
    process.env.NODE_ENV = "production";
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    expect(() => getPaymentProvider()).toThrow(
      /Online payments are temporarily unavailable/,
    );
  });

  it("uses sandbox outside production when Razorpay is unset", () => {
    process.env.NODE_ENV = "test";
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    expect(getPaymentProvider().name).toBe("sandbox");
  });
});
