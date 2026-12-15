import { describe, expect, it } from "vitest";
import {
  createSandboxProvider,
  razorpayWebhookSignature,
} from "./provider";

describe("payment provider", () => {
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
});
