import type { PrismaClient } from "@docbook/database";

/** A refund event can arrive before our own row of that refund is written. */
const ROW_MAY_FOLLOW_MS = 10 * 60_000;

/**
 * refund.processed and refund.failed: how a refund that the gateway first
 * called "pending" ended. "later" asks for the event again. Refunds made by
 * hand at the gateway have no row here and are "unknown".
 */
export async function applyRefundEvent(
  db: PrismaClient,
  input: { provider: string; failed: boolean; payload: unknown },
  now = new Date(),
): Promise<"done" | "later" | "unknown"> {
  const entity = (
    input.payload as {
      payload?: { refund?: { entity?: { id?: string; created_at?: number } } };
    }
  ).payload?.refund?.entity;
  if (!entity?.id) return "unknown";
  const refund = await db.refund.findFirst({
    where: {
      providerRefundId: entity.id,
      payment: { provider: input.provider },
    },
    include: { payment: true },
  });
  if (!refund) {
    const age = now.getTime() - (entity.created_at ?? 0) * 1000;
    return age < ROW_MAY_FOLLOW_MS ? "later" : "unknown";
  }
  const { payment } = refund;
  const failedFee = await db.$transaction(async (tx) => {
    const { count } = await tx.refund.updateMany({
      where: {
        id: refund.id,
        // A refund the gateway has finished is not changed by an old event.
        status: input.failed ? { in: ["PENDING", "PROCESSED"] } : "PENDING",
      },
      data: input.failed
        ? { status: "FAILED", processedAt: null }
        : { status: "PROCESSED", processedAt: now },
    });
    if (count === 0) return false;
    if (!input.failed) {
      const open = await tx.refund.count({
        where: { paymentId: payment.id, status: "PENDING" },
      });
      if (open === 0) {
        await tx.payment.updateMany({
          where: { id: payment.id, status: "REFUND_PENDING" },
          data: { status: "REFUNDED" },
        });
      }
      return false;
    }
    await tx.auditLog.create({
      data: {
        actorId: null,
        action: "payment.refund_failed",
        entityType: "payment",
        entityId: payment.id,
        metadata: { refundId: refund.id, amountPaise: refund.amountPaise },
      },
    });
    if (!payment.tourismFeeId) return false;
    // The money is held again, so that "Send again" can send it.
    const left = await tx.refund.count({
      where: { paymentId: payment.id, status: { not: "FAILED" } },
    });
    await tx.payment.update({
      where: { id: payment.id },
      data: { status: left > 0 ? "PARTIALLY_REFUNDED" : "PAID" },
    });
    const fee = await tx.tourismFee.updateMany({
      where: {
        id: payment.tourismFeeId,
        state: { in: ["REFUNDED", "REFUND_SENDING"] },
      },
      data: { state: "REFUND_FAILED", refundStateAt: now },
    });
    return fee.count > 0;
  });
  if (failedFee) {
    const { noticeTourismFeeCheck } = await import("../tourism/notices");
    await noticeTourismFeeCheck(db);
  }
  return "done";
}
