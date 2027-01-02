import { reportError } from "../administration/errors";
import type { Prisma, PrismaClient, TourismFee } from "@docbook/database";
import { LOCALES } from "@docbook/i18n";
import { refundHeldPayments } from "../appointments/changes";
import { AuthorizationError } from "../authz/permissions";
import { createInvoiceForPayment } from "../invoices/service";
import {
  buildTaxInclusiveBreakdown,
  getInvoiceGstMode,
  type GstMode,
} from "../invoices/tax";
import {
  getPaymentProvider,
  getPaymentsAvailability,
  type PaymentProvider,
} from "../payments/provider";
import { nextInvoiceNumber } from "../payments/service";
import {
  canBeTourismCoordinator,
  denyTourismAction,
  isTourismOps,
  lockOpenTourismCase,
  lockTourismCase,
  requireTourismAccess,
} from "./access";
import { getTourismFeeConfig, type TourismFeeConfig } from "./config";
import { recordTourismEvent } from "./events";
import { TOURISM_FEE_TEXT_VERSION } from "./fee-text";
import { tourismInvalid } from "./input";
import { isTourismCaseOpen, type TourismStage } from "./lifecycle";
import { noticeTourismFee, noticeTourismFeeCheck } from "./notices";

/*
 * The coordination fee: what a patient may pay the platform for coordinating
 * one trip. Nothing on a case waits for it.
 *
 * The terms are written once, on the fee row, when the patient agrees, and every
 * later sum uses that row and never the settings. Every change of `state` that
 * depends on the case is made while holding the case row lock, so of a payment
 * and a cancel at the same moment one always sees the other.
 *
 * Only what the patient does looks at the switch. Captures and refunds do not.
 */

const OPEN_PAYMENT = ["CREATED", "PENDING"] as const;
/** The coordinator's own work, so the platform is the seller on the invoice. */
const INVOICE_LINE = "Medical travel coordination fee";

/** A rate chosen in Settings is charged, so it must be on the invoice too. */
function gstOf(rateBps: number): { rateBps: number; mode: GstMode } {
  const mode = getInvoiceGstMode();
  return { rateBps, mode: mode === "none" ? "cgst_sgst" : mode };
}

type Shares = Pick<
  TourismFee,
  "refundNewPct" | "refundPlanningPct" | "refundConfirmedPct"
>;

export type TourismFeeOffer = Shares & {
  /** Sent back on paying, so that nobody pays another price than they saw. */
  key: string;
  textVersion: string;
  feePaise: number;
  gstPaise: number;
  gstRateBps: number;
  totalPaise: number;
};

/** Pure. The split is the one the invoice will show, to the paisa. */
export function tourismFeeOffer(c: TourismFeeConfig): TourismFeeOffer {
  const totalPaise = c.gstIncluded
    ? c.amountPaise
    : c.amountPaise + Math.round((c.amountPaise * c.gstRateBps) / 10_000);
  const { taxPaise } = buildTaxInclusiveBreakdown({
    totalPaise,
    lineDescription: INVOICE_LINE,
    ...gstOf(c.gstRateBps),
  });
  const { refundNewPct, refundPlanningPct, refundConfirmedPct } = c;
  return {
    key: [
      TOURISM_FEE_TEXT_VERSION,
      totalPaise,
      c.gstRateBps,
      refundNewPct,
      refundPlanningPct,
      refundConfirmedPct,
    ].join("-"),
    textVersion: TOURISM_FEE_TEXT_VERSION,
    feePaise: totalPaise - taxPaise,
    gstPaise: taxPaise,
    gstRateBps: c.gstRateBps,
    totalPaise,
    refundNewPct,
    refundPlanningPct,
    refundConfirmedPct,
  };
}

/** Null while Settings are not complete or online payments are not set up. */
async function currentOffer(db: PrismaClient): Promise<TourismFeeOffer | null> {
  if (!getPaymentsAvailability().available) return null;
  const config = await getTourismFeeConfig(db);
  return config && tourismFeeOffer(config);
}

export type TourismFeeStage = "new" | "planning" | "confirmed";

export function tourismFeeStage({ status, pausedFrom }: TourismStage) {
  const at = status === "PAUSED" ? (pausedFrom ?? "SUBMITTED") : status;
  if (at === "SUBMITTED") return "new" satisfies TourismFeeStage;
  return at === "CONFIRMED" || at === "IN_PROGRESS"
    ? ("confirmed" satisfies TourismFeeStage)
    : ("planning" satisfies TourismFeeStage);
}

const shareAt = (fee: Shares, stage: TourismFeeStage) =>
  ({
    new: fee.refundNewPct,
    planning: fee.refundPlanningPct,
    confirmed: fee.refundConfirmedPct,
  })[stage];

/** Whole paise, rounded down. */
const shareOf = (totalPaise: number, pct: number) =>
  Math.floor((totalPaise * pct) / 100);

const REFUNDS = {
  refunds: {
    where: { status: { not: "FAILED" } },
    select: { amountPaise: true, status: true },
  },
} satisfies Prisma.PaymentInclude;
const WITH_REFUNDS = {
  payments: { include: REFUNDS },
} satisfies Prisma.TourismFeeInclude;
type FeeWithRefunds = Prisma.TourismFeeGetPayload<{
  include: typeof WITH_REFUNDS;
}>;

const refundsOf = (fee: FeeWithRefunds) =>
  fee.payments.flatMap((p) => p.refunds);
const refundedOf = (fee: FeeWithRefunds) =>
  refundsOf(fee).reduce((sum, r) => sum + r.amountPaise, 0);

/* ---------------- What people see ---------------- */

export type TourismFeeStatus =
  "PAID" | "REFUND_ON_WAY" | "REFUND_CHECK" | "PARTLY_REFUNDED" | "REFUNDED";

export type TourismFeeDto = Shares & {
  id: string;
  status: TourismFeeStatus;
  feePaise: number;
  gstPaise: number;
  gstRateBps: number;
  totalPaise: number;
  paidAt: string | null;
  /** Sent back so far. */
  refundedPaise: number;
  /** For the receipt, the patient only. */
  invoiceId: string | null;
};

export type TourismFeeView = {
  /** Can be paid now. For staff: the patient is asked for this. */
  offer: TourismFeeOffer | null;
  /** Money that arrived, newest first. More than one only after a mix-up that was refunded. */
  fees: TourismFeeDto[];
  /** What goes back if this viewer cancels the trip now; null without a paid fee. */
  cancelRefundPaise: number | null;
};

function feeStatus(fee: FeeWithRefunds): TourismFeeStatus {
  if (fee.state === "REFUND_FAILED") return "REFUND_CHECK";
  if (fee.state === "REFUND_DUE" || fee.state === "REFUND_SENDING") {
    return "REFUND_ON_WAY";
  }
  const refunded = refundedOf(fee);
  if (refunded === 0) return "PAID";
  if (refundsOf(fee).some((r) => r.status === "PENDING")) {
    return "REFUND_ON_WAY";
  }
  return refunded >= fee.totalPaise ? "REFUNDED" : "PARTLY_REFUNDED";
}

/** Null for helpers: what the patient pays is not theirs to see. */
export async function getTourismFee(
  db: PrismaClient,
  viewerUserId: string,
  caseId: string,
): Promise<TourismFeeView | null> {
  const { row, access } = await requireTourismAccess(db, viewerUserId, caseId);
  if (!access.actor) return null;
  const [rows, current] = await Promise.all([
    db.tourismFee.findMany({
      where: { caseId, paidAt: { not: null } },
      include: {
        payments: {
          include: { ...REFUNDS, invoice: { select: { id: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    currentOffer(db),
  ]);
  const paid = rows.find((f) => f.state === "PAID");
  const open = isTourismCaseOpen(row.status);
  const stage = { status: row.status, pausedFrom: row.pausedFromStatus };
  return {
    offer: open && row.status !== "PAUSED" && !paid ? current : null,
    fees: rows.map((f) => ({
      id: f.id,
      status: feeStatus(f),
      feePaise: f.feePaise,
      gstPaise: f.gstPaise,
      gstRateBps: f.gstRateBps,
      totalPaise: f.totalPaise,
      refundNewPct: f.refundNewPct,
      refundPlanningPct: f.refundPlanningPct,
      refundConfirmedPct: f.refundConfirmedPct,
      paidAt: f.paidAt?.toISOString() ?? null,
      refundedPaise: refundedOf(f),
      invoiceId:
        access.actor === "patient"
          ? (f.payments.find((p) => p.invoice)?.invoice?.id ?? null)
          : null,
    })),
    cancelRefundPaise:
      open && paid
        ? Math.max(
            0,
            shareOf(
              paid.totalPaise,
              access.actor === "staff"
                ? 100
                : shareAt(paid, tourismFeeStage(stage)),
            ) - refundedOf(paid),
          )
        : null,
  };
}

/* ---------------- Paying ---------------- */

function conflict(code: string, message: string): never {
  throw new AuthorizationError(code, message, 409);
}

/** Its late money is still taken in and given back: FAILED, not CANCELLED. */
async function voidFee(tx: Prisma.TransactionClient, feeId: string) {
  await tx.tourismFee.update({
    where: { id: feeId },
    data: { state: "VOID" },
  });
  await tx.payment.updateMany({
    where: { tourismFeeId: feeId, status: { in: [...OPEN_PAYMENT] } },
    data: { status: "FAILED" },
  });
}

/**
 * The patient agrees to the price and the refund rules on the screen and gets a
 * payment to pay. Asked again with the same terms it is the same payment, so
 * two taps or two phones cannot be charged twice.
 */
export async function startTourismFee(
  db: PrismaClient,
  patientUserId: string,
  caseId: string,
  input: { key: string; textVersion: string; textLanguage: string },
  provider?: PaymentProvider,
): Promise<{ paymentId: string; provider: string; totalPaise: number }> {
  const { access } = await requireTourismAccess(db, patientUserId, caseId);
  if (access.role !== "PATIENT") denyTourismAction();
  if (!(LOCALES as readonly string[]).includes(input.textLanguage)) {
    tourismInvalid("The language of the text is missing.");
  }
  const offer = await currentOffer(db);
  if (!offer) conflict("INVALID_STATE", "There is no fee to pay now.");
  if (
    input.key !== offer.key ||
    input.textVersion !== TOURISM_FEE_TEXT_VERSION
  ) {
    conflict(
      "INVALID_STATE",
      "The fee or its rules have changed. Refresh and read them again.",
    );
  }
  const pay = provider ?? getPaymentProvider();
  const { key: _key, ...terms } = offer;
  const payment = await db.$transaction(async (tx) => {
    await lockOpenTourismCase(tx, caseId);
    const { status } = await tx.tourismCase.findUniqueOrThrow({
      where: { id: caseId },
      select: { status: true },
    });
    if (status === "PAUSED") {
      conflict("INVALID_STATE", "Resume the request before you pay.");
    }
    const active = await tx.tourismFee.findFirst({
      where: { caseId, state: { in: ["PENDING", "PAID"] } },
      include: { payments: { orderBy: { createdAt: "desc" }, take: 1 } },
    });
    if (active?.state === "PAID") {
      conflict("ALREADY_PAID", "This fee has already been paid.");
    }
    if (active) {
      const [open] = active.payments;
      const same = (Object.keys(terms) as (keyof typeof terms)[]).every(
        (k) => terms[k] === active[k],
      );
      if (
        same &&
        open?.provider === pay.name &&
        (OPEN_PAYMENT as readonly string[]).includes(open.status)
      ) {
        return open;
      }
      await voidFee(tx, active.id);
    }
    const fee = await tx.tourismFee.create({
      data: {
        ...terms,
        caseId,
        patientUserId,
        textLanguage: input.textLanguage,
      },
    });
    const created = await tx.payment.create({
      data: {
        provider: pay.name,
        amountPaise: fee.totalPaise,
        currency: "INR",
        status: "CREATED",
        purpose: "COORDINATION_FEE",
        idempotencyKey: `fee-${fee.id}`,
        payerUserId: patientUserId,
        tourismFeeId: fee.id,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: patientUserId,
        action: "payment.coordination_fee_checkout",
        entityType: "payment",
        entityId: created.id,
        metadata: { tourismFeeId: fee.id, ...terms },
      },
    });
    return created;
  });
  if (!payment.providerOrderId) {
    // Outside the lock, as it can be slow. If two get here, the first order
    // stays and the other is never shown to anyone.
    const order = await pay.createOrder({
      amountPaise: payment.amountPaise,
      currency: payment.currency,
      receipt: `fee_${payment.id}`.slice(0, 40),
      notes: { purpose: "COORDINATION_FEE" },
    });
    await db.payment.updateMany({
      where: { id: payment.id, status: "CREATED", providerOrderId: null },
      data: { providerOrderId: order.orderId, status: "PENDING" },
    });
  }
  return {
    paymentId: payment.id,
    provider: payment.provider,
    totalPaise: payment.amountPaise,
  };
}

/**
 * Webhook step for COORDINATION_FEE payments. A capture that cannot be used any
 * more (the trip ended, or the fee was replaced by another) goes back in full.
 */
export async function markTourismFeePaid(
  db: PrismaClient,
  payment: { id: string; tourismFeeId: string | null; payerUserId: string },
  providerPaymentId: string,
  provider: PaymentProvider,
  now = new Date(),
): Promise<void> {
  const feeId = payment.tourismFeeId;
  if (!feeId) throw new Error("Coordination fee payment without its fee");
  const { caseId } = await db.tourismFee.findUniqueOrThrow({
    where: { id: feeId },
    select: { caseId: true },
  });
  const done = await db.$transaction(async (tx) => {
    if (caseId) await lockTourismCase(tx, caseId);
    const { count } = await tx.payment.updateMany({
      where: {
        id: payment.id,
        status: { in: [...OPEN_PAYMENT, "FAILED"] },
      },
      data: { status: "PAID", providerPaymentId, paidAt: now },
    });
    // Another delivery of the same news was faster.
    if (count === 0) return null;
    const [fee, trip] = await Promise.all([
      tx.tourismFee.findUniqueOrThrow({ where: { id: feeId } }),
      caseId ? tx.tourismCase.findUnique({ where: { id: caseId } }) : null,
    ]);
    if (fee.state !== "PENDING" || !trip || !isTourismCaseOpen(trip.status)) {
      await tx.tourismFee.update({
        where: { id: feeId },
        data: {
          state: "REFUND_DUE",
          paidAt: now,
          refundStage: "late",
          refundPct: 100,
          refundDuePaise: fee.totalPaise,
          refundStateAt: now,
        },
      });
      return { trip: null };
    }
    await tx.tourismFee.update({
      where: { id: feeId },
      data: { state: "PAID", paidAt: now },
    });
    await createInvoiceForPayment(tx as unknown as PrismaClient, payment.id, {
      amountPaise: fee.totalPaise,
      currency: "INR",
      lineDescription: INVOICE_LINE,
      invoiceNumber: nextInvoiceNumber(),
      gst: gstOf(fee.gstRateBps),
    });
    await recordTourismEvent(tx, {
      caseId: trip.id,
      actorUserId: payment.payerUserId,
      type: "fee_paid",
      data: { feeId },
      visibility: "PATIENT",
    });
    return { trip };
  });
  if (!done) return;
  if (!done.trip) {
    await sendTourismFeeRefund(db, feeId, null, provider);
    return;
  }
  const { trip } = done;
  await noticeTourismFee(db, trip.patientUserId, "paid", trip);
  if (
    trip.coordinatorUserId &&
    (await canBeTourismCoordinator(db, trip.coordinatorUserId))
  ) {
    await noticeTourismFee(db, trip.coordinatorUserId, "paidForStaff", trip);
  }
}

/* ---------------- Giving back ---------------- */

/**
 * Part of the transaction that ends a case, which holds its row lock. An unpaid
 * fee can no longer be used. Of a paid one the agreed share is due when the
 * patient cancels, all of it when staff do, and nothing after a finished trip.
 *
 * Returns the fee to pass to sendTourismFeeRefund once committed. If that never
 * happens the sweep sends it.
 */
export async function settleTourismFee(
  tx: Prisma.TransactionClient,
  caseId: string,
  end: {
    from: TourismStage;
    to: "CANCELLED" | "CLOSED";
    byStaff: boolean;
    /** What the canceller was shown to come back; null: that no fee was paid. */
    seenPaise?: number | null;
  },
  now = new Date(),
): Promise<string | null> {
  const same = (backPaise: number | null) => {
    if (end.to !== "CANCELLED" || end.seenPaise === undefined) return;
    if (end.seenPaise === backPaise) return;
    conflict(
      "REFUND_CHANGED",
      "The amount you get back has changed. Nothing was cancelled. Please look at the new amount and decide again.",
    );
  };
  const fee = await tx.tourismFee.findFirst({
    where: { caseId, state: { in: ["PENDING", "PAID"] } },
    include: WITH_REFUNDS,
  });
  if (fee?.state !== "PAID") same(null);
  if (!fee) return null;
  if (fee.state === "PENDING") {
    await voidFee(tx, fee.id);
    return null;
  }
  if (end.to === "CLOSED") return null;
  const stage = tourismFeeStage(end.from);
  const refundPct = end.byStaff ? 100 : shareAt(fee, stage);
  const refundDuePaise = shareOf(fee.totalPaise, refundPct);
  const left = Math.max(0, refundDuePaise - refundedOf(fee));
  same(left);
  const due = left > 0;
  await tx.tourismFee.update({
    where: { id: fee.id },
    data: {
      refundStage: end.byStaff ? "team" : stage,
      refundPct,
      refundDuePaise,
      refundStateAt: now,
      ...(due ? { state: "REFUND_DUE" as const } : {}),
    },
  });
  return due ? fee.id : null;
}

/** Sends what is due, once: only the caller that claims it does. Never throws. */
export async function sendTourismFeeRefund(
  db: PrismaClient,
  feeId: string,
  actorUserId: string | null,
  provider?: PaymentProvider,
): Promise<void> {
  try {
    const { count } = await db.tourismFee.updateMany({
      where: { id: feeId, state: "REFUND_DUE" },
      data: { state: "REFUND_SENDING", refundStateAt: new Date() },
    });
    if (count === 1) await deliver(db, feeId, actorUserId, provider);
  } catch (error) {
    // Still due, or being sent: the sweep looks at both.
    console.error("[tourism] fee refund", feeId, error);
    reportError(db, { source: "web", place: "coordination fee refund", error });
  }
}

async function deliver(
  db: PrismaClient,
  feeId: string,
  actorUserId: string | null,
  provider?: PaymentProvider,
): Promise<void> {
  const fee = await db.tourismFee.findUniqueOrThrow({
    where: { id: feeId },
    include: WITH_REFUNDS,
  });
  const left = (fee.refundDuePaise ?? 0) - refundedOf(fee);
  let sent = true;
  if (left > 0) {
    const { outcome } = await refundHeldPayments(
      db,
      { tourismFeeId: feeId },
      100,
      actorUserId,
      fee.refundStage === "late"
        ? "Payment arrived after the fee could no longer be used."
        : "Medical travel request cancelled.",
      { tourismFeeId: feeId },
      provider,
      left,
    );
    sent = !outcome.failed && outcome.refundedPaise === left;
  }
  await finish(db, fee, sent);
}

/** After an attempt: say how it went, on the fee, the timeline and to people. */
async function finish(
  db: PrismaClient,
  fee: Pick<TourismFee, "id" | "caseId">,
  sent: boolean,
): Promise<void> {
  const trip = await db.$transaction(async (tx) => {
    const { count } = await tx.tourismFee.updateMany({
      where: { id: fee.id, state: "REFUND_SENDING" },
      data: {
        state: sent ? "REFUNDED" : "REFUND_FAILED",
        refundStateAt: new Date(),
      },
    });
    if (count === 0) return undefined;
    if (!fee.caseId) return null;
    await recordTourismEvent(tx, {
      caseId: fee.caseId,
      // Ours, whoever cancelled the trip.
      actorUserId: null,
      type: sent ? "fee_refunded" : "fee_refund_failed",
      data: { feeId: fee.id },
      visibility: sent ? "PATIENT" : "STAFF",
    });
    return tx.tourismCase.findUnique({ where: { id: fee.caseId } });
  });
  if (trip === undefined) return;
  if (!sent) await noticeTourismFeeCheck(db);
  else if (trip) await noticeTourismFee(db, trip.patientUserId, "refund", trip);
}

const LEFT_BEHIND_MS = 2 * 60_000;
const STUCK_MS = 30 * 60_000;

/**
 * Sweep step. Sends what a stopped process, or an erasure, left due. An attempt
 * that never ended may have reached the gateway, so it is not repeated: an admin
 * is asked to look.
 */
export async function sweepTourismFeeRefunds(
  db: PrismaClient,
  now = new Date(),
  provider?: PaymentProvider,
): Promise<number> {
  const before = (ms: number) => ({
    refundStateAt: { lt: new Date(now.getTime() - ms) },
  });
  const [due, stuck] = await Promise.all([
    db.tourismFee.findMany({
      where: { state: "REFUND_DUE", ...before(LEFT_BEHIND_MS) },
      select: { id: true },
      take: 100,
    }),
    db.tourismFee.findMany({
      where: { state: "REFUND_SENDING", ...before(STUCK_MS) },
      select: { id: true, caseId: true },
      take: 100,
    }),
  ]);
  for (const { id } of due) await sendTourismFeeRefund(db, id, null, provider);
  for (const fee of stuck) await finish(db, fee, false);
  return due.length + stuck.length;
}

/* ---------------- Super Admin ---------------- */

async function requireFinance(db: PrismaClient, userId: string) {
  if (!(await isTourismOps(db, userId))) {
    throw new AuthorizationError("FORBIDDEN", "Super Admins only.", 403);
  }
}

export type TourismFeeFinance = {
  count: number;
  collectedPaise: number;
  /** GST inside collectedPaise. */
  gstPaise: number;
  refundedPaise: number;
  keptPaise: number;
  /** Refunds that did not go through. */
  checks: {
    id: string;
    reference: string | null;
    leftPaise: number;
    providerPaymentId: string | null;
    since: string | null;
  }[];
};

/** All coordination fees so far, apart from doctors' money. Works with the switch off. */
export async function getTourismFeeFinance(
  db: PrismaClient,
  adminUserId: string,
): Promise<TourismFeeFinance> {
  await requireFinance(db, adminUserId);
  const [paid, refunds, failed] = await Promise.all([
    db.tourismFee.aggregate({
      where: { paidAt: { not: null } },
      _count: true,
      _sum: { totalPaise: true, gstPaise: true },
    }),
    db.refund.aggregate({
      where: {
        status: { not: "FAILED" },
        payment: { purpose: "COORDINATION_FEE" },
      },
      _sum: { amountPaise: true },
    }),
    db.tourismFee.findMany({
      where: { state: "REFUND_FAILED" },
      include: { ...WITH_REFUNDS, case: { select: { reference: true } } },
      orderBy: { refundStateAt: "asc" },
      take: 500,
    }),
  ]);
  const collectedPaise = paid._sum.totalPaise ?? 0;
  const refundedPaise = refunds._sum.amountPaise ?? 0;
  return {
    count: paid._count,
    collectedPaise,
    gstPaise: paid._sum.gstPaise ?? 0,
    refundedPaise,
    keptPaise: collectedPaise - refundedPaise,
    checks: failed.map((f) => ({
      id: f.id,
      reference: f.case?.reference ?? null,
      leftPaise: Math.max(0, (f.refundDuePaise ?? 0) - refundedOf(f)),
      providerPaymentId:
        f.payments.find((p) => p.providerPaymentId)?.providerPaymentId ?? null,
      since: f.refundStateAt?.toISOString() ?? null,
    })),
  };
}

/**
 * After looking at the gateway, a Super Admin sends a failed refund again, or
 * records that the money did go back.
 */
export async function resolveTourismFeeRefund(
  db: PrismaClient,
  adminUserId: string,
  feeId: string,
  action: "retry" | "done",
  provider?: PaymentProvider,
): Promise<{ ok: true }> {
  await requireFinance(db, adminUserId);
  await db.$transaction(async (tx) => {
    const { count } = await tx.tourismFee.updateMany({
      where: { id: feeId, state: "REFUND_FAILED" },
      data: { state: "REFUND_SENDING", refundStateAt: new Date() },
    });
    if (count === 0) {
      conflict("INVALID_STATE", "This refund has changed. Refresh the page.");
    }
    await tx.auditLog.create({
      data: {
        actorId: adminUserId,
        action: `payment.coordination_fee_refund_${action}`,
        entityType: "tourism_fee",
        entityId: feeId,
      },
    });
    if (action !== "done") return;
    const fee = await tx.tourismFee.findUniqueOrThrow({
      where: { id: feeId },
      include: WITH_REFUNDS,
    });
    const left = (fee.refundDuePaise ?? 0) - refundedOf(fee);
    const paid = fee.payments.find((p) => p.paidAt);
    if (left <= 0 || !paid) return;
    await tx.refund.create({
      data: {
        paymentId: paid.id,
        amountPaise: left,
        status: "PROCESSED",
        reason: "Seen at the gateway and recorded by an admin.",
        processedAt: new Date(),
      },
    });
    await tx.payment.update({
      where: { id: paid.id },
      data: {
        status:
          refundedOf(fee) + left >= paid.amountPaise
            ? "REFUNDED"
            : "PARTIALLY_REFUNDED",
      },
    });
  });
  // With "done" nothing is left to send, and this only finishes the fee.
  await deliver(db, feeId, adminUserId, provider);
  return { ok: true };
}
