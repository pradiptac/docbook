import type { Prisma, PrismaClient } from "@docbook/database";
import type {
  AppointmentCheckoutInput,
  SubscriptionCheckoutInput,
} from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { confirmHold, expireStaleHolds } from "../appointments/service";
import { grantPlanByCode } from "../subscriptions/service";
import {
  type PaymentProvider,
  getPaymentProvider,
  razorpayWebhookSignature,
} from "./provider";
import { createInvoiceForPayment } from "../invoices/service";

const paymentInclude = {
  tourismFee: { select: { caseId: true } },
  invoice: { include: { lines: { orderBy: { sortOrder: "asc" as const } } } },
  refunds: true,
  appointment: {
    select: {
      id: true,
      status: true,
      paymentStatus: true,
      feePaise: true,
      expiresAt: true,
      doctor: { select: { slug: true, displayName: true } },
    },
  },
  plan: {
    select: {
      id: true,
      code: true,
      name: true,
      pricePaise: true,
      currency: true,
      audience: true,
      billingInterval: true,
    },
  },
} satisfies Prisma.PaymentInclude;

export type PaymentWithRelations = Prisma.PaymentGetPayload<{
  include: typeof paymentInclude;
}>;

/** How long a held slot waits once the patient has started paying. */
export const PAYMENT_HOLD_TTL_MS = 15 * 60 * 1000;

export function nextInvoiceNumber(): string {
  const stamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
  const rand = Math.floor(Math.random() * 9000 + 1000);
  return `INV-${stamp}-${rand}`;
}

export async function createAppointmentCheckout(
  db: PrismaClient,
  payerUserId: string,
  input: AppointmentCheckoutInput,
  provider: PaymentProvider = getPaymentProvider(),
): Promise<{
  payment: PaymentWithRelations;
  order: { orderId: string; publicKey: string; amountPaise: number; currency: string; provider: string };
}> {
  const existing = await db.payment.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    include: paymentInclude,
  });
  if (existing) {
    if (existing.payerUserId !== payerUserId) {
      throw new AuthorizationError(
        "IDEMPOTENCY_CONFLICT",
        "Idempotency key belongs to another user.",
        409,
      );
    }
    return {
      payment: existing,
      order: {
        orderId: existing.providerOrderId ?? existing.id,
        publicKey:
          provider.name === "razorpay"
            ? process.env.RAZORPAY_KEY_ID || "razorpay"
            : "sandbox_key",
        amountPaise: existing.amountPaise,
        currency: existing.currency,
        provider: existing.provider,
      },
    };
  }

  await expireStaleHolds(db);
  const appointment = await db.appointment.findUnique({
    where: { id: input.appointmentId },
  });
  if (!appointment || appointment.patientUserId !== payerUserId) {
    throw new AuthorizationError(
      "APPOINTMENT_NOT_FOUND",
      "Appointment not found.",
      404,
    );
  }
  if (appointment.status !== "HELD" && appointment.status !== "CONFIRMED") {
    throw new AuthorizationError(
      "INVALID_STATE",
      `Cannot pay for appointment in status ${appointment.status}.`,
      409,
    );
  }
  if (
    appointment.paymentStatus === "PAID" ||
    appointment.paymentStatus === "REFUND_PENDING" ||
    appointment.paymentStatus === "REFUNDED"
  ) {
    throw new AuthorizationError(
      "ALREADY_PAID",
      "This visit has already been paid for.",
      409,
    );
  }
  // An open order for this visit is reused, so a retry never charges twice.
  const open = await db.payment.findFirst({
    where: {
      appointmentId: appointment.id,
      payerUserId,
      purpose: "APPOINTMENT",
      status: { in: ["CREATED", "PENDING"] },
      provider: provider.name,
    },
    include: paymentInclude,
    orderBy: { createdAt: "desc" },
  });
  if (appointment.status === "HELD") {
    // Give the patient time to finish paying; a late capture is refunded.
    const until = new Date(Date.now() + PAYMENT_HOLD_TTL_MS);
    if (!appointment.expiresAt || appointment.expiresAt < until) {
      await db.appointment.updateMany({
        where: { id: appointment.id, status: "HELD" },
        data: { expiresAt: until },
      });
    }
  }
  // A patient who changes the coupon or credit choice mid-checkout gets a new
  // order at the new price. The old order is marked FAILED (not CANCELLED) so a
  // late capture on it is still processed and refunded, never lost; its coupon
  // and credit go back right away.
  const wantCode = input.couponCode?.trim().toUpperCase() || null;
  const wantCredit = Boolean(input.useCredit);
  if (open && (open.couponCode !== wantCode || open.creditPaise > 0 !== wantCredit)) {
    const superseded = await db.payment.updateMany({
      where: { id: open.id, status: { in: ["CREATED", "PENDING"] } },
      data: { status: "FAILED" },
    });
    if (superseded.count > 0) {
      const { releaseCouponForPayment } = await import("../offers/coupons");
      const { restoreCreditSpend } = await import("../offers/credits");
      await releaseCouponForPayment(db, open.id, "Checkout changed.");
      await restoreCreditSpend(db, open.id, "Checkout changed.");
    }
  } else if (open) {
    return {
      payment: open,
      order: {
        orderId: open.providerOrderId ?? open.id,
        publicKey:
          provider.name === "razorpay"
            ? process.env.RAZORPAY_KEY_ID || "razorpay"
            : "sandbox_key",
        amountPaise: open.amountPaise,
        currency: open.currency,
        provider: open.provider,
      },
    };
  }
  const feePaise = appointment.feePaise ?? 0;
  if (feePaise <= 0) {
    throw new AuthorizationError(
      "PAYMENT_NOT_REQUIRED",
      "This appointment has no fee to collect online.",
      400,
    );
  }

  const { splitAppointmentAmount } = await import("./platform-fee");
  const split = splitAppointmentAmount(feePaise);
  // Coupon off the doctor's fee, then referral credit; GST is worked out on
  // what is paid when the invoice is issued.
  const { resolveOffers, commitOffers } = await import("../offers/checkout");
  const specs = await db.doctorSpeciality.findMany({
    where: { doctorProfileId: appointment.doctorProfileId },
    select: { specialityId: true },
  });
  const offers = await resolveOffers(db, payerUserId, {
    listPaise: split.doctorPaise,
    extraPaise: split.platformFeePaise,
    target: {
      kind: "appointment",
      doctorProfileId: appointment.doctorProfileId,
      specialityIds: specs.map((x) => x.specialityId),
    },
    couponCode: input.couponCode,
    useCredit: input.useCredit,
  });
  const amountPaise = offers.price.payablePaise;

  const order = await provider.createOrder({
    amountPaise,
    currency: "INR",
    receipt: `appt_${appointment.id}`.slice(0, 40),
    notes: {
      appointmentId: appointment.id,
      purpose: "APPOINTMENT",
      platformFeePaise: String(split.platformFeePaise),
    },
  });

  const payment = await db.$transaction(async (tx) => {
    const created = await tx.payment.create({
      data: {
        provider: order.provider,
        providerOrderId: order.orderId,
        amountPaise,
        platformFeePaise: split.platformFeePaise,
        discountPaise: offers.price.discountPaise,
        creditPaise: offers.price.creditPaise,
        couponCode: offers.coupon?.code ?? null,
        currency: order.currency,
        status: "PENDING",
        purpose: "APPOINTMENT",
        idempotencyKey: input.idempotencyKey,
        payerUserId,
        appointmentId: appointment.id,
        metadata: {
          receipt: order.orderId,
          doctorFeePaise: split.doctorPaise,
          platformFeePaise: split.platformFeePaise,
          listPaise: split.totalPaise,
          discountPaise: offers.price.discountPaise,
          creditPaise: offers.price.creditPaise,
          taxPaise: offers.price.taxPaise,
        },
      },
      include: paymentInclude,
    });
    await commitOffers(tx, { userId: payerUserId, paymentId: created.id, offers });
    await tx.appointment.update({
      where: { id: appointment.id },
      data: {
        paymentStatus: "PENDING",
        platformFeePaise: split.platformFeePaise,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: payerUserId,
        action: "payment.appointment_checkout",
        entityType: "payment",
        entityId: created.id,
        metadata: {
          orderId: order.orderId,
          amountPaise,
          platformFeePaise: split.platformFeePaise,
          couponCode: offers.coupon?.code ?? null,
          discountPaise: offers.price.discountPaise,
          creditPaise: offers.price.creditPaise,
        },
      },
    });
    return created;
  });

  return {
    payment,
    order: {
      orderId: order.orderId,
      publicKey: order.publicKey,
      amountPaise: order.amountPaise,
      currency: order.currency,
      provider: order.provider,
    },
  };
}

export async function createSubscriptionCheckout(
  db: PrismaClient,
  payerUserId: string,
  input: SubscriptionCheckoutInput,
  owner: { kind: "doctor"; doctorProfileId: string } | { kind: "clinic"; clinicId: string },
  provider: PaymentProvider = getPaymentProvider(),
): Promise<{
  payment: PaymentWithRelations;
  order: {
    orderId: string;
    publicKey: string;
    amountPaise: number;
    currency: string;
    provider: string;
    providerSubscriptionId?: string;
    seatQuantity?: number;
    nextBillingAt?: string;
  };
}> {
  const existing = await db.payment.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    include: paymentInclude,
  });
  if (existing) {
    if (existing.payerUserId !== payerUserId) {
      throw new AuthorizationError(
        "IDEMPOTENCY_CONFLICT",
        "Idempotency key belongs to another user.",
        409,
      );
    }
    const meta = (existing.metadata ?? {}) as Record<string, unknown>;
    return {
      payment: existing,
      order: {
        orderId: existing.providerOrderId ?? existing.id,
        publicKey:
          provider.name === "razorpay"
            ? process.env.RAZORPAY_KEY_ID || "razorpay"
            : "sandbox_key",
        amountPaise: existing.amountPaise,
        currency: existing.currency,
        provider: existing.provider,
        providerSubscriptionId: existing.providerSubscriptionId ?? undefined,
        seatQuantity:
          typeof meta.seatQuantity === "number" ? meta.seatQuantity : undefined,
        nextBillingAt:
          typeof meta.nextBillingAt === "string" ? meta.nextBillingAt : undefined,
      },
    };
  }

  const plan = await db.subscriptionPlan.findUnique({ where: { code: input.planCode } });
  if (!plan || !plan.isActive) {
    throw new AuthorizationError("PLAN_NOT_FOUND", "Plan not found.", 404);
  }
  const audience = owner.kind === "doctor" ? "DOCTOR" : "CLINIC";
  if (plan.audience !== audience) {
    throw new AuthorizationError(
      "PLAN_AUDIENCE_MISMATCH",
      "Plan is not available for this account type.",
      400,
    );
  }
  const unitPaise = plan.pricePaise ?? 0;
  if (unitPaise <= 0) {
    throw new AuthorizationError(
      "PLAN_FREE",
      "This plan does not require payment. Use grant/free assignment instead.",
      400,
    );
  }

  const seatQuantity = Math.max(1, Math.min(500, input.seatQuantity ?? 1));
  const useRecurring =
    input.recurring !== false &&
    typeof provider.createRecurringSubscription === "function";
  const ownerId =
    owner.kind === "doctor" ? owner.doctorProfileId : owner.clinicId;
  const notes = {
    planCode: plan.code,
    purpose: "SUBSCRIPTION",
    ownerKind: owner.kind,
    ownerId,
    seatQuantity: String(seatQuantity),
  };

  let orderId: string;
  let publicKey: string;
  let amountPaise: number;
  let currency: string;
  let providerName: string;
  let providerSubscriptionId: string | undefined;
  let nextBillingAt: string | undefined;

  if (useRecurring) {
    const interval =
      plan.billingInterval === "YEARLY" ? "yearly" : "monthly";
    const recurring = await provider.createRecurringSubscription!({
      planName: plan.name,
      amountPaise: unitPaise,
      currency: plan.currency || "INR",
      interval,
      seatQuantity,
      notes,
    });
    orderId = recurring.orderId ?? recurring.subscriptionId;
    publicKey = recurring.publicKey;
    amountPaise = recurring.amountPaise;
    currency = recurring.currency;
    providerName = recurring.provider;
    providerSubscriptionId = recurring.subscriptionId;
    nextBillingAt = recurring.nextBillingAt;
  } else {
    const order = await provider.createOrder({
      amountPaise: unitPaise * seatQuantity,
      currency: plan.currency || "INR",
      receipt: `sub_${plan.code}`.slice(0, 40),
      notes,
    });
    orderId = order.orderId;
    publicKey = order.publicKey;
    amountPaise = order.amountPaise;
    currency = order.currency;
    providerName = order.provider;
  }

  const payment = await db.payment.create({
    data: {
      provider: providerName,
      providerOrderId: orderId,
      providerSubscriptionId: providerSubscriptionId ?? null,
      amountPaise,
      currency,
      status: "PENDING",
      purpose: "SUBSCRIPTION",
      idempotencyKey: input.idempotencyKey,
      payerUserId,
      planId: plan.id,
      metadata: {
        planCode: plan.code,
        ownerKind: owner.kind,
        ownerId,
        seatQuantity,
        recurring: useRecurring,
        nextBillingAt: nextBillingAt ?? null,
      },
    },
    include: paymentInclude,
  });

  await db.auditLog.create({
    data: {
      actorId: payerUserId,
      action: "payment.subscription_checkout",
      entityType: "payment",
      entityId: payment.id,
      metadata: {
        planCode: plan.code,
        orderId,
        seatQuantity,
        providerSubscriptionId: providerSubscriptionId ?? null,
      },
    },
  });

  return {
    payment,
    order: {
      orderId,
      publicKey,
      amountPaise,
      currency,
      provider: providerName,
      providerSubscriptionId,
      seatQuantity,
      nextBillingAt,
    },
  };
}

export async function issueInvoice(
  db: PrismaClient,
  paymentId: string,
  opts: {
    amountPaise: number;
    currency: string;
    billingName?: string;
    planSnapshot?: Prisma.InputJsonValue;
    lineDescription: string;
  },
) {
  return createInvoiceForPayment(db, paymentId, {
    amountPaise: opts.amountPaise,
    currency: opts.currency,
    billingName: opts.billingName,
    planSnapshot: opts.planSnapshot,
    lineDescription: opts.lineDescription,
    invoiceNumber: nextInvoiceNumber(),
  });
}

async function markAppointmentPaidOrRefund(
  db: PrismaClient,
  payment: {
    id: string;
    appointmentId: string | null;
    amountPaise: number;
    payerUserId: string;
    discountPaise: number;
    creditPaise: number;
    couponCode: string | null;
  },
  providerPaymentId: string,
  provider: PaymentProvider,
) {
  if (!payment.appointmentId) return;

  await expireStaleHolds(db);
  const appointment = await db.appointment.findUnique({
    where: { id: payment.appointmentId },
  });
  if (!appointment) return;

  // The visit was already paid through another order (e.g. the patient changed
  // the coupon and paid the new order): refund this capture alone and leave
  // the visit's own payment state untouched.
  if (appointment.paymentStatus === "PAID") {
    const already = await db.payment.findFirst({
      where: { appointmentId: appointment.id, status: "PAID", id: { not: payment.id } },
      select: { id: true },
    });
    if (already) {
      await db.payment.update({
        where: { id: payment.id },
        data: { status: "REFUND_PENDING", providerPaymentId, paidAt: new Date() },
      });
      const refund = await provider.createRefund({
        providerPaymentId,
        amountPaise: payment.amountPaise,
        notes: { reason: "duplicate_payment" },
      });
      await db.refund.create({
        data: {
          paymentId: payment.id,
          amountPaise: payment.amountPaise,
          status: refund.status === "processed" ? "PROCESSED" : "PENDING",
          providerRefundId: refund.providerRefundId,
          reason: "Visit was already paid through another order.",
          processedAt: refund.status === "processed" ? new Date() : null,
        },
      });
      await db.payment.update({
        where: { id: payment.id },
        data: { status: refund.status === "processed" ? "REFUNDED" : "REFUND_PENDING" },
      });
      await db.auditLog.create({
        data: {
          actorId: payment.payerUserId,
          action: "payment.duplicate_capture_refunded",
          entityType: "payment",
          entityId: payment.id,
          metadata: { appointmentId: appointment.id, keptPaymentId: already.id },
        },
      });
      return;
    }
  }

  // Late payment after hold expired / cancelled — refund, do not double-book.
  if (
    appointment.status === "EXPIRED" ||
    appointment.status === "CANCELLED" ||
    (appointment.status === "HELD" &&
      appointment.expiresAt &&
      appointment.expiresAt.getTime() < Date.now())
  ) {
    if (appointment.status === "HELD") {
      await db.appointment.update({
        where: { id: appointment.id },
        data: { status: "EXPIRED", paymentStatus: "REFUND_PENDING" },
      });
    } else {
      await db.appointment.update({
        where: { id: appointment.id },
        data: { paymentStatus: "REFUND_PENDING" },
      });
    }

    await db.payment.update({
      where: { id: payment.id },
      data: {
        status: "REFUND_PENDING",
        providerPaymentId,
        paidAt: new Date(),
      },
    });

    const refund = await provider.createRefund({
      providerPaymentId,
      amountPaise: payment.amountPaise,
      notes: { reason: "hold_expired_or_cancelled" },
    });
    await db.refund.create({
      data: {
        paymentId: payment.id,
        amountPaise: payment.amountPaise,
        status: refund.status === "processed" ? "PROCESSED" : "PENDING",
        providerRefundId: refund.providerRefundId,
        reason: "Payment captured after hold expired or appointment cancelled.",
        processedAt: refund.status === "processed" ? new Date() : null,
      },
    });
    await db.payment.update({
      where: { id: payment.id },
      data: {
        status: refund.status === "processed" ? "REFUNDED" : "REFUND_PENDING",
      },
    });
    if (refund.status === "processed") {
      await db.appointment.update({
        where: { id: appointment.id },
        data: { paymentStatus: "REFUNDED" },
      });
    }
    const { onOfferPaymentRefunded } = await import("../offers/checkout");
    await onOfferPaymentRefunded(db, payment.id).catch(() => undefined);
    await db.auditLog.create({
      data: {
        actorId: payment.payerUserId,
        action: "payment.late_capture_refunded",
        entityType: "payment",
        entityId: payment.id,
        metadata: { appointmentId: appointment.id },
      },
    });
    return;
  }

  await db.payment.update({
    where: { id: payment.id },
    data: {
      status: "PAID",
      providerPaymentId,
      paidAt: new Date(),
    },
  });
  await db.appointment.update({
    where: { id: appointment.id },
    data: { paymentStatus: "PAID" },
  });
  const { offerLineDescription, onOfferPaymentCaptured } = await import("../offers/checkout");
  await onOfferPaymentCaptured(db, payment.id);
  await issueInvoice(db, payment.id, {
    amountPaise: payment.amountPaise,
    currency: "INR",
    lineDescription: offerLineDescription(appointment.modality === "HOME_VISIT" ? "Home visit fee" : "Consultation fee", payment),
  });

  if (appointment.status === "HELD") {
    await confirmHold(db, payment.payerUserId, appointment.id);
  }
}

async function activateSubscriptionFromPayment(
  db: PrismaClient,
  payment: {
    id: string;
    amountPaise: number;
    currency: string;
    payerUserId: string;
    planId: string | null;
    providerSubscriptionId?: string | null;
    metadata: Prisma.JsonValue | null;
  },
  providerPaymentId: string,
) {
  const meta = (payment.metadata ?? {}) as {
    planCode?: string;
    ownerKind?: string;
    ownerId?: string;
    seatQuantity?: number;
    nextBillingAt?: string | null;
  };
  if (!payment.planId || !meta.planCode || !meta.ownerKind || !meta.ownerId) {
    throw new Error("Subscription payment missing plan/owner metadata");
  }

  const owner =
    meta.ownerKind === "doctor"
      ? ({ kind: "doctor" as const, doctorProfileId: meta.ownerId })
      : ({ kind: "clinic" as const, clinicId: meta.ownerId });

  const subscription = await grantPlanByCode(db, owner, meta.planCode, {
    actorId: payment.payerUserId,
    seatQuantity: meta.seatQuantity,
    providerSubscriptionId: payment.providerSubscriptionId,
    nextBillingAt: meta.nextBillingAt,
  });

  await db.payment.update({
    where: { id: payment.id },
    data: {
      status: "PAID",
      providerPaymentId,
      paidAt: new Date(),
      subscriptionId: subscription.id,
    },
  });

  const plan = await db.subscriptionPlan.findUnique({
    where: { id: payment.planId },
  });
  await issueInvoice(db, payment.id, {
    amountPaise: payment.amountPaise,
    currency: payment.currency,
    lineDescription: plan ? `${plan.name} subscription` : "Subscription",
    planSnapshot: plan
      ? {
          code: plan.code,
          name: plan.name,
          pricePaise: plan.pricePaise,
          currency: plan.currency,
          billingInterval: plan.billingInterval,
        }
      : undefined,
  });
}

export type WebhookProcessResult = {
  /** Set when a `webhook_event` row was written (never for unsigned / id-less rejects). */
  webhookEventId: string | null;
  status: "PROCESSED" | "IGNORED" | "FAILED" | "DUPLICATE";
  paymentId?: string;
  reason?: string;
};

function isStableWebhookEventId(eventId: string): boolean {
  const id = eventId.trim();
  if (!id || id === "unknown") return false;
  if (id.startsWith("anon_")) return false;
  return id.length >= 8 && id.length <= 200;
}

/**
 * Process a provider webhook. Idempotent on (provider, eventId).
 * Never trusts client-side payment success — this is the activation path.
 *
 * D-046: Verify signature **before** inserting `webhook_event` so a forged
 * request cannot poison the unique (provider, eventId) ledger. Reject
 * missing/unstable event ids (no `anon_*` fallbacks).
 */
export async function processPaymentWebhook(
  db: PrismaClient,
  opts: {
    provider: string;
    eventId: string;
    eventType: string;
    rawBody: string;
    signature: string | null;
    payload: unknown;
  },
  paymentProvider: PaymentProvider = getPaymentProvider(),
): Promise<WebhookProcessResult> {
  if (!opts.signature?.trim()) {
    return {
      webhookEventId: null,
      status: "FAILED",
      reason: "Missing webhook signature",
    };
  }

  if (!isStableWebhookEventId(opts.eventId)) {
    return {
      webhookEventId: null,
      status: "FAILED",
      reason: "Missing or unstable webhook event id",
    };
  }

  const signatureValid = paymentProvider.verifyWebhookSignature(
    opts.rawBody,
    opts.signature,
  );
  if (!signatureValid) {
    return {
      webhookEventId: null,
      status: "FAILED",
      reason: "Invalid webhook signature",
    };
  }

  // Ledger row: a retry of an event that failed earlier is processed again;
  // only events already PROCESSED or IGNORED are duplicates.
  let stored: { id: string };
  try {
    stored = await db.webhookEvent.create({
      data: {
        provider: opts.provider,
        eventId: opts.eventId,
        eventType: opts.eventType,
        signatureValid: true,
        payload: opts.payload as Prisma.InputJsonValue,
        status: "RECEIVED",
        error: null,
      },
    });
  } catch (error) {
    if (
      !(error && typeof error === "object" && "code" in error && (error as { code: string }).code === "P2002")
    ) {
      throw error;
    }
    const again = await db.webhookEvent.findUnique({
      where: { provider_eventId: { provider: opts.provider, eventId: opts.eventId } },
    });
    if (!again) throw error;
    if (again.status === "PROCESSED" || again.status === "IGNORED") {
      return { webhookEventId: again.id, status: "DUPLICATE" };
    }
    stored = again;
  }

  try {
    const payload = opts.payload as {
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            amount?: number;
            status?: string;
          };
        };
        order?: { entity?: { id?: string } };
      };
    };

    const entity = payload.payload?.payment?.entity;
    const orderId = entity?.order_id ?? payload.payload?.order?.entity?.id;
    const providerPaymentId = entity?.id;

    // Care plan renewals arrive as subscription charges, not order captures.
    if (opts.eventType === "subscription.charged") {
      const sub = (opts.payload as { payload?: { subscription?: { entity?: { id?: string } } } }).payload?.subscription?.entity;
      const { renewCarePlanFromCharge } = await import("../offers/care-plans");
      const handled =
        sub?.id && entity?.id
          ? await renewCarePlanFromCharge(db, {
              provider: opts.provider,
              providerSubscriptionId: sub.id,
              providerPaymentId: entity.id,
              amountPaise: entity.amount ?? 0,
            })
          : false;
      await db.webhookEvent.update({
        where: { id: stored.id },
        data: { status: handled ? "PROCESSED" : "IGNORED", processedAt: new Date() },
      });
      return { webhookEventId: stored.id, status: handled ? "PROCESSED" : "IGNORED" };
    }

    if (opts.eventType === "refund.processed" || opts.eventType === "refund.failed") {
      const { applyRefundEvent } = await import("./refund-events");
      const result = await applyRefundEvent(db, {
        provider: opts.provider,
        failed: opts.eventType === "refund.failed",
        payload: opts.payload,
      });
      const status = result === "done" ? "PROCESSED" : result === "later" ? "FAILED" : "IGNORED";
      await db.webhookEvent.update({
        where: { id: stored.id },
        data: { status, error: result === "later" ? "Refund not recorded yet" : null, processedAt: new Date() },
      });
      return { webhookEventId: stored.id, status };
    }

    // Only a capture moves money: "authorized" can still be voided.
    const isCapture = opts.eventType === "payment.captured";

    if (!isCapture || !orderId || !providerPaymentId) {
      await db.webhookEvent.update({
        where: { id: stored.id },
        data: { status: "IGNORED", processedAt: new Date() },
      });
      return { webhookEventId: stored.id, status: "IGNORED" };
    }

    const payment = await db.payment.findFirst({
      where: { provider: opts.provider, providerOrderId: orderId },
    });
    if (!payment) {
      await db.webhookEvent.update({
        where: { id: stored.id },
        data: {
          status: "FAILED",
          error: "Payment not found for order",
          processedAt: new Date(),
        },
      });
      return { webhookEventId: stored.id, status: "FAILED" };
    }

    if (!["CREATED", "PENDING", "FAILED"].includes(payment.status)) {
      await db.webhookEvent.update({
        where: { id: stored.id },
        data: { status: "PROCESSED", processedAt: new Date() },
      });
      return {
        webhookEventId: stored.id,
        status: "DUPLICATE",
        paymentId: payment.id,
      };
    }

    if (payment.purpose === "SECOND_OPINION") {
      const { markSecondOpinionPaid } = await import("../opinions/service");
      await markSecondOpinionPaid(db, payment, providerPaymentId, paymentProvider);
    } else if (payment.purpose === "LAB_TEST") {
      const { markLabBookingPaid } = await import("../labs/bookings");
      await markLabBookingPaid(db, payment, providerPaymentId, paymentProvider);
    } else if (payment.purpose === "REACH_PACKAGE") {
      const { activateReachCampaignFromPayment } = await import("../reach/campaigns");
      await activateReachCampaignFromPayment(db, payment, providerPaymentId, paymentProvider);
    } else if (payment.purpose === "CARE_PLAN") {
      const { activateCarePlanFromPayment } = await import("../offers/care-plans");
      await activateCarePlanFromPayment(db, payment, providerPaymentId, paymentProvider);
    } else if (payment.purpose === "APPOINTMENT") {
      await markAppointmentPaidOrRefund(
        db,
        payment,
        providerPaymentId,
        paymentProvider,
      );
    } else if (payment.purpose === "INSTANT_CONSULT") {
      const { markInstantConsultPaid } = await import("../instant-consult/service");
      await markInstantConsultPaid(db, payment, providerPaymentId, paymentProvider);
    } else if (payment.purpose === "COORDINATION_FEE") {
      const { markTourismFeePaid } = await import("../tourism/fee");
      await markTourismFeePaid(db, payment, providerPaymentId, paymentProvider);
    } else {
      await activateSubscriptionFromPayment(db, payment, providerPaymentId);
    }

    await db.webhookEvent.update({
      where: { id: stored.id },
      data: { status: "PROCESSED", processedAt: new Date() },
    });

    const { emitPartnerEvent } = await import("../webhooks/service");
    if (payment.appointmentId) {
      const appt = await db.appointment.findUnique({
        where: { id: payment.appointmentId },
        select: {
          id: true,
          doctorProfileId: true,
          associationId: true,
          clinicBranchId: true,
          startsAt: true,
          status: true,
        },
      });
      if (appt) {
        const { emitAppointmentEvent } = await import("../webhooks/service");
        await emitAppointmentEvent(db, "payment.captured", {
          ...appt,
          paymentStatus: "PAID",
        }, {
          paymentId: payment.id,
          amountPaise: payment.amountPaise,
          providerPaymentId,
        }).catch(() => undefined);
      }
    } else if (payment.subscriptionId) {
      const sub = await db.subscription.findUnique({
        where: { id: payment.subscriptionId },
        select: { doctorProfileId: true, clinicId: true },
      });
      if (sub) {
        await emitPartnerEvent(db, {
          event: "payment.captured",
          doctorProfileId: sub.doctorProfileId,
          clinicId: sub.clinicId,
          data: {
            paymentId: payment.id,
            purpose: payment.purpose,
            amountPaise: payment.amountPaise,
            subscriptionId: payment.subscriptionId,
            providerPaymentId,
          },
        }).catch(() => undefined);
      }
    }

    return {
      webhookEventId: stored.id,
      status: "PROCESSED",
      paymentId: payment.id,
    };
  } catch (error) {
    // Record the failure and let the provider retry the delivery.
    await db.webhookEvent
      .update({
        where: { id: stored.id },
        data: {
          status: "FAILED",
          error: (error instanceof Error ? error.message : String(error)).slice(0, 500),
          processedAt: new Date(),
        },
      })
      .catch(() => undefined);
    throw error;
  }
}

export async function getPaymentForUser(
  db: PrismaClient,
  userId: string,
  paymentId: string,
) {
  const payment = await db.payment.findUnique({
    where: { id: paymentId },
    include: paymentInclude,
  });
  if (!payment || payment.payerUserId !== userId) {
    throw new AuthorizationError("PAYMENT_NOT_FOUND", "Payment not found.", 404);
  }
  return payment;
}

export async function initiateRefund(
  db: PrismaClient,
  actorUserId: string,
  paymentId: string,
  opts: { amountPaise?: number; reason?: string } = {},
  provider: PaymentProvider = getPaymentProvider(),
) {
  const payment = await db.payment.findUnique({ where: { id: paymentId } });
  if (!payment) {
    throw new AuthorizationError("PAYMENT_NOT_FOUND", "Payment not found.", 404);
  }
  // Manual refunds are an admin tool. Patients get refunds by cancelling the
  // visit, where the change policy decides the amount.
  const admin = await db.userRole.findFirst({
    where: { userId: actorUserId, role: "SUPER_ADMIN" },
    select: { id: true },
  });
  if (!admin) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "Refunds are issued when a visit is cancelled.",
      403,
    );
  }
  if (payment.status !== "PAID" && payment.status !== "PARTIALLY_REFUNDED") {
    throw new AuthorizationError(
      "INVALID_STATE",
      `Cannot refund payment in status ${payment.status}.`,
      409,
    );
  }
  if (!payment.providerPaymentId) {
    throw new AuthorizationError(
      "MISSING_PROVIDER_PAYMENT",
      "Payment has no provider payment id.",
      409,
    );
  }

  // Never refund more than is still held on this payment.
  const prior = await db.refund.aggregate({
    where: { paymentId: payment.id, status: { not: "FAILED" } },
    _sum: { amountPaise: true },
  });
  const remaining = payment.amountPaise - (prior._sum.amountPaise ?? 0);
  const amountPaise = opts.amountPaise ?? remaining;
  if (!Number.isInteger(amountPaise) || amountPaise <= 0 || amountPaise > remaining) {
    throw new AuthorizationError(
      "INVALID_AMOUNT",
      `Refund must be between ₹0.01 and ₹${(remaining / 100).toFixed(2)}.`,
      400,
    );
  }
  const result = await provider.createRefund({
    providerPaymentId: payment.providerPaymentId,
    amountPaise,
    notes: opts.reason ? { reason: opts.reason } : undefined,
  });

  const refund = await db.refund.create({
    data: {
      paymentId: payment.id,
      amountPaise,
      status: result.status === "processed" ? "PROCESSED" : "PENDING",
      providerRefundId: result.providerRefundId,
      reason: opts.reason,
      processedAt: result.status === "processed" ? new Date() : null,
    },
  });

  const fully = amountPaise >= payment.amountPaise;
  await db.payment.update({
    where: { id: payment.id },
    data: {
      status: fully
        ? result.status === "processed"
          ? "REFUNDED"
          : "REFUND_PENDING"
        : "PARTIALLY_REFUNDED",
    },
  });

  if (payment.appointmentId && fully && result.status === "processed") {
    await db.appointment.update({
      where: { id: payment.appointmentId },
      data: { paymentStatus: "REFUNDED" },
    });
  }
  if (amountPaise >= remaining) {
    const { onOfferPaymentRefunded } = await import("../offers/checkout");
    await onOfferPaymentRefunded(db, payment.id).catch(() => undefined);
  }

  await db.auditLog.create({
    data: {
      actorId: actorUserId,
      action: "payment.refund_initiated",
      entityType: "payment",
      entityId: payment.id,
      metadata: { refundId: refund.id, amountPaise },
    },
  });

  return refund;
}

export function toPaymentDto(row: PaymentWithRelations) {
  return {
    id: row.id,
    provider: row.provider,
    providerOrderId: row.providerOrderId,
    providerPaymentId: row.providerPaymentId,
    amountPaise: row.amountPaise,
    currency: row.currency,
    status: row.status,
    purpose: row.purpose,
    idempotencyKey: row.idempotencyKey,
    appointmentId: row.appointmentId,
    subscriptionId: row.subscriptionId,
    instantConsultId: row.instantConsultId,
    planId: row.planId,
    carePlanSubscriptionId: row.carePlanSubscriptionId,
    labBookingId: row.labBookingId,
    secondOpinionId: row.secondOpinionId,
    tourismCaseId: row.tourismFee?.caseId ?? null,
    reachCampaignId: row.reachCampaignId,
    providerSubscriptionId: row.providerSubscriptionId,
    discountPaise: row.discountPaise,
    creditPaise: row.creditPaise,
    couponCode: row.couponCode,
    paidAt: row.paidAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    appointment: row.appointment,
    plan: row.plan,
    invoice: row.invoice
      ? {
          id: row.invoice.id,
          invoiceNumber: row.invoice.invoiceNumber,
          amountPaise: row.invoice.amountPaise,
          taxPaise: row.invoice.taxPaise,
          currency: row.invoice.currency,
          status: row.invoice.status,
          pdfAvailable: Boolean(row.invoice.pdfObjectKey),
          issuedAt: row.invoice.issuedAt.toISOString(),
          lines: row.invoice.lines.map((l) => ({
            id: l.id,
            kind: l.kind,
            description: l.description,
            quantity: l.quantity,
            unitAmountPaise: l.unitAmountPaise,
            taxRateBps: l.taxRateBps,
            amountPaise: l.amountPaise,
            sortOrder: l.sortOrder,
          })),
        }
      : null,
    refunds: row.refunds.map((r) => ({
      id: r.id,
      amountPaise: r.amountPaise,
      status: r.status,
      reason: r.reason,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

/** Simulate a sandbox capture (tests / local only). */
export async function simulateSandboxCapture(
  db: PrismaClient,
  paymentId: string,
  provider: PaymentProvider = getPaymentProvider(),
) {
  if (process.env.NODE_ENV === "production") {
    throw new AuthorizationError(
      "SANDBOX_DISABLED",
      "Capture simulation is not available in production.",
      403,
    );
  }
  if (provider.name !== "sandbox") {
    throw new AuthorizationError(
      "SANDBOX_ONLY",
      "Capture simulation is only available with the sandbox provider.",
      400,
    );
  }
  const payment = await db.payment.findUnique({ where: { id: paymentId } });
  if (!payment?.providerOrderId) {
    throw new AuthorizationError("PAYMENT_NOT_FOUND", "Payment not found.", 404);
  }
  const eventId = `evt_sandbox_${payment.id}_${Date.now()}`;
  const payload = {
    event: "payment.captured",
    payload: {
      payment: {
        entity: {
          id: `pay_sandbox_${payment.id}`,
          order_id: payment.providerOrderId,
          amount: payment.amountPaise,
          status: "captured",
        },
      },
    },
  };
  const rawBody = JSON.stringify(payload);
  const secret =
    process.env.RAZORPAY_WEBHOOK_SECRET ||
    process.env.PAYMENT_WEBHOOK_SECRET ||
    "sandbox_whsec";
  const signature = razorpayWebhookSignature(rawBody, secret);
  return processPaymentWebhook(
    db,
    {
      provider: "sandbox",
      eventId,
      eventType: "payment.captured",
      rawBody,
      signature,
      payload,
    },
    provider,
  );
}
