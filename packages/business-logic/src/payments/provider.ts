import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { AuthorizationError } from "../authz/permissions";
import { getIntegration } from "../settings/integration-keys";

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

export type CreateRecurringSubscriptionInput = {
  planName: string;
  amountPaise: number;
  currency: string;
  /** Quarterly bills every 3 months (Razorpay: monthly period, interval 3). */
  interval: "monthly" | "quarterly" | "yearly";
  totalCount?: number;
  customerNotify?: boolean;
  notes?: Record<string, string>;
  seatQuantity?: number;
};

export type CreateRecurringSubscriptionResult = {
  provider: string;
  subscriptionId: string;
  /** Checkout / order id when the provider returns one for first charge. */
  orderId?: string;
  amountPaise: number;
  currency: string;
  publicKey: string;
  nextBillingAt?: string;
};

export type PaymentProvider = {
  name: string;
  /** Publishable key of the account this provider talks to (Razorpay key id). */
  publicKey?: string;
  createOrder(input: CreateOrderInput): Promise<CreateOrderResult>;
  createRefund(input: CreateRefundInput): Promise<CreateRefundResult>;
  /**
   * Native recurring subscription (Razorpay Subscriptions / sandbox).
   * Optional — sandbox always implements; Razorpay when credentials present.
   */
  createRecurringSubscription?(
    input: CreateRecurringSubscriptionInput,
  ): Promise<CreateRecurringSubscriptionResult>;
  /** Stop a recurring subscription (at the end of the paid cycle by default). */
  cancelRecurringSubscription?(input: { subscriptionId: string; atCycleEnd?: boolean }): Promise<void>;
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
    async createRecurringSubscription(input) {
      const subscriptionId = `sub_sandbox_${randomBytes(8).toString("hex")}`;
      const seats = Math.max(1, input.seatQuantity ?? 1);
      return {
        provider: "sandbox",
        subscriptionId,
        orderId: `order_sandbox_${randomBytes(8).toString("hex")}`,
        amountPaise: input.amountPaise * seats,
        currency: input.currency,
        publicKey: "sandbox_key",
        nextBillingAt: new Date(
          Date.now() + (input.interval === "yearly" ? 365 : input.interval === "quarterly" ? 91 : 30) * 86400_000,
        ).toISOString(),
      };
    },
    async cancelRecurringSubscription() {
      /* nothing to stop in the sandbox */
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
    publicKey: opts.keyId,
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
      if (body.status === "failed") {
        throw new Error(`Razorpay refund failed: ${body.id}`);
      }
      return {
        providerRefundId: body.id,
        status: body.status === "processed" ? "processed" : "pending",
      };
    },
    async createRecurringSubscription(input) {
      const seats = Math.max(1, input.seatQuantity ?? 1);
      const period = input.interval === "yearly" ? "yearly" : "monthly";
      const every = input.interval === "quarterly" ? 3 : 1;
      const planRes = await fetch("https://api.razorpay.com/v1/plans", {
        method: "POST",
        headers: {
          authorization: authHeader,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          period,
          interval: every,
          item: {
            name: `${input.planName} × ${seats}`,
            amount: input.amountPaise * seats,
            currency: input.currency,
          },
          notes: input.notes,
        }),
      });
      if (!planRes.ok) {
        const text = await planRes.text();
        throw new Error(`Razorpay plan failed: ${planRes.status} ${text}`);
      }
      const planBody = (await planRes.json()) as { id: string };
      const subRes = await fetch("https://api.razorpay.com/v1/subscriptions", {
        method: "POST",
        headers: {
          authorization: authHeader,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          plan_id: planBody.id,
          total_count: input.totalCount ?? (period === "yearly" ? 10 : every === 3 ? 40 : 120),
          customer_notify: input.customerNotify ?? 1,
          notes: {
            ...input.notes,
            seatQuantity: String(seats),
          },
        }),
      });
      if (!subRes.ok) {
        const text = await subRes.text();
        throw new Error(`Razorpay subscription failed: ${subRes.status} ${text}`);
      }
      const subBody = (await subRes.json()) as {
        id: string;
        current_start?: number;
        charge_at?: number;
      };
      const next =
        subBody.charge_at != null
          ? new Date(subBody.charge_at * 1000).toISOString()
          : undefined;
      return {
        provider: "razorpay",
        subscriptionId: subBody.id,
        amountPaise: input.amountPaise * seats,
        currency: input.currency,
        publicKey: opts.keyId,
        nextBillingAt: next,
      };
    },
    async cancelRecurringSubscription(input) {
      const res = await fetch(
        `https://api.razorpay.com/v1/subscriptions/${encodeURIComponent(input.subscriptionId)}/cancel`,
        {
          method: "POST",
          headers: { authorization: authHeader, "content-type": "application/json" },
          body: JSON.stringify({ cancel_at_cycle_end: input.atCycleEnd === false ? 0 : 1 }),
        },
      );
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Razorpay cancel failed: ${res.status} ${text}`);
      }
    },
    verifyWebhookSignature(rawBody, signature) {
      if (!signature) return false;
      const expected = razorpayWebhookSignature(rawBody, opts.webhookSecret);
      return safeEqualHex(expected, signature);
    },
  };
}

export type PaymentsAvailability = {
  available: boolean;
  provider: "razorpay" | "sandbox" | null;
  publicKey: string | null;
  message: string | null;
};

/** Non-throwing probe for UI gates (Pay buttons, subscription checkout). */
export function getPaymentsAvailability(): PaymentsAvailability {
  const keys = getIntegration("razorpay").values;
  if (keys.keyId) {
    return {
      available: true,
      provider: "razorpay",
      publicKey: keys.keyId,
      message: null,
    };
  }
  // Also when the saved keys are not read yet: never a sandbox on a live site.
  if (process.env.NODE_ENV === "production") {
    return {
      available: false,
      provider: null,
      publicKey: null,
      message:
        "Online payments are temporarily unavailable. Pay at the clinic or try again later.",
    };
  }
  return {
    available: true,
    provider: "sandbox",
    publicKey: null,
    message: null,
  };
}

/** Key the checkout page opens with: always from the account that made the order. */
export function checkoutPublicKey(provider: PaymentProvider): string {
  return provider.name === "razorpay" ? provider.publicKey || "razorpay" : "sandbox_key";
}

export function getPaymentProvider(): PaymentProvider {
  const { keyId, keySecret, webhookSecret } = getIntegration("razorpay").values;
  if (keyId && keySecret && webhookSecret) {
    return createRazorpayProvider({ keyId, keySecret, webhookSecret });
  }
  const status = getPaymentsAvailability();
  if (!status.available) {
    throw new AuthorizationError(
      "PAYMENTS_UNAVAILABLE",
      status.message ??
        "Online payments are temporarily unavailable. Pay at the clinic or try again later.",
      503,
    );
  }
  return createSandboxProvider(
    process.env.RAZORPAY_WEBHOOK_SECRET?.trim() ||
      process.env.PAYMENT_WEBHOOK_SECRET ||
      "sandbox_whsec",
  );
}
