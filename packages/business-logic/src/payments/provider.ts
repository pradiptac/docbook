import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export type CreateOrderInput = {
  amountPaise: number;
  currency: string;
  receipt: string;
  notes?: Record<string, string>;
};

export type CreateOrderResult = {
  provider: string;
  orderId: string;
  amountPaise: number;
  currency: string;
  /** Publishable key for client checkout (Razorpay key id). */
  publicKey: string;
};

export type CreateRefundInput = {
  providerPaymentId: string;
  amountPaise: number;
  notes?: Record<string, string>;
};

export type CreateRefundResult = {
  providerRefundId: string;
  status: "pending" | "processed";
};

export type PaymentProvider = {
  name: string;
  createOrder(input: CreateOrderInput): Promise<CreateOrderResult>;
  createRefund(input: CreateRefundInput): Promise<CreateRefundResult>;
  /**
   * Verify webhook signature. Returns false when invalid.
   * Razorpay: HMAC SHA256 of raw body with webhook secret.
   */
  verifyWebhookSignature(rawBody: string, signature: string | null): boolean;
};

export function razorpayWebhookSignature(
  rawBody: string,
  secret: string,
): string {
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  try {
    const ba = Buffer.from(a, "utf8");
    const bb = Buffer.from(b, "utf8");
    if (ba.length !== bb.length) return false;
    return timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

/** In-memory / DB-free sandbox provider for local + CI. */
export function createSandboxProvider(webhookSecret = "sandbox_whsec"): PaymentProvider {
  return {
    name: "sandbox",
    async createOrder(input) {
      return {
        provider: "sandbox",
        orderId: `order_sandbox_${randomBytes(8).toString("hex")}`,
        amountPaise: input.amountPaise,
        currency: input.currency,
        publicKey: "sandbox_key",
      };
    },
    async createRefund() {
      return {
        providerRefundId: `rfnd_sandbox_${randomBytes(6).toString("hex")}`,
        status: "processed",
      };
    },
    verifyWebhookSignature(rawBody, signature) {
      if (!signature) return false;
      const expected = razorpayWebhookSignature(rawBody, webhookSecret);
      return safeEqualHex(expected, signature);
    },
  };
}

export function createRazorpayProvider(opts: {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
}): PaymentProvider {
  const authHeader =
    "Basic " + Buffer.from(`${opts.keyId}:${opts.keySecret}`).toString("base64");

  return {
    name: "razorpay",
    async createOrder(input) {
      const res = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          authorization: authHeader,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          amount: input.amountPaise,
          currency: input.currency,
          receipt: input.receipt.slice(0, 40),
          notes: input.notes,
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Razorpay order failed: ${res.status} ${text}`);
      }
      const body = (await res.json()) as { id: string; amount: number; currency: string };
      return {
        provider: "razorpay",
        orderId: body.id,
        amountPaise: body.amount,
        currency: body.currency,
        publicKey: opts.keyId,
      };
    },
    async createRefund(input) {
      const res = await fetch(
        `https://api.razorpay.com/v1/payments/${encodeURIComponent(input.providerPaymentId)}/refund`,
        {
          method: "POST",
          headers: {
            authorization: authHeader,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            amount: input.amountPaise,
            notes: input.notes,
          }),
        },
      );
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Razorpay refund failed: ${res.status} ${text}`);
      }
      const body = (await res.json()) as { id: string; status: string };
      return {
        providerRefundId: body.id,
        status: body.status === "processed" ? "processed" : "pending",
      };
    },
    verifyWebhookSignature(rawBody, signature) {
      if (!signature) return false;
      const expected = razorpayWebhookSignature(rawBody, opts.webhookSecret);
      return safeEqualHex(expected, signature);
    },
  };
}

export function getPaymentProvider(): PaymentProvider {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (keyId && keySecret && webhookSecret) {
    return createRazorpayProvider({ keyId, keySecret, webhookSecret });
  }
  return createSandboxProvider(
    webhookSecret || process.env.PAYMENT_WEBHOOK_SECRET || "sandbox_whsec",
  );
}
