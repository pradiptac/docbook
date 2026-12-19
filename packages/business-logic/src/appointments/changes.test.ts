import { describe, expect, it } from "vitest";
import { cleanVisitPolicy, DEFAULT_VISIT_POLICY, patientChangeOptions, refundVisit } from "./changes";

const NOW = new Date("2026-12-20T06:00:00Z");
const inHours = (h: number) => new Date(NOW.getTime() + h * 3_600_000);
const visit = (h: number, extra: Partial<{ status: string; rescheduleCount: number; providerChangedAt: Date | null }> = {}) => ({
  status: "CONFIRMED",
  startsAt: inHours(h),
  rescheduleCount: 0,
  providerChangedAt: null,
  ...extra,
});

describe("patientChangeOptions", () => {
  it("gives a full refund well ahead of the visit", () => {
    const o = patientChangeOptions(DEFAULT_VISIT_POLICY, visit(48), 50000, NOW);
    expect(o.canCancel).toBe(true);
    expect(o.canReschedule).toBe(true);
    expect(o.refundPercent).toBe(100);
    expect(o.refundPaise).toBe(50000);
    expect(o.fullRefundUntil).toBe(inHours(24).toISOString());
  });

  it("applies the late refund inside the full-refund window", () => {
    const o = patientChangeOptions(DEFAULT_VISIT_POLICY, visit(10), 50000, NOW);
    expect(o.refundPercent).toBe(50);
    expect(o.refundPaise).toBe(25000);
    expect(o.fullRefundUntil).toBeNull();
  });

  it("closes online changes at the cut-off", () => {
    const o = patientChangeOptions(DEFAULT_VISIT_POLICY, visit(1), 50000, NOW);
    expect(o.canCancel).toBe(false);
    expect(o.cancelBlock).toBe("cutoff");
    expect(o.rescheduleBlock).toBe("cutoff");
  });

  it("respects switched-off cancel and the reschedule limit", () => {
    const policy = { ...DEFAULT_VISIT_POLICY, patientCanCancel: false };
    const o = patientChangeOptions(policy, visit(48, { rescheduleCount: 2 }), 0, NOW);
    expect(o.cancelBlock).toBe("policy");
    expect(o.rescheduleBlock).toBe("limit");
  });

  it("gives one free change after the doctor moved the visit", () => {
    const policy = { ...DEFAULT_VISIT_POLICY, patientCanCancel: false, patientCanReschedule: false };
    const o = patientChangeOptions(policy, visit(1, { providerChangedAt: inHours(-2), rescheduleCount: 9 }), 40000, NOW);
    expect(o.freeChange).toBe(true);
    expect(o.canCancel).toBe(true);
    expect(o.canReschedule).toBe(true);
    expect(o.refundPercent).toBe(100);
  });

  it("lets unconfirmed holds be cancelled but not moved", () => {
    const o = patientChangeOptions({ ...DEFAULT_VISIT_POLICY, patientCanCancel: false }, visit(1, { status: "HELD" }), 0, NOW);
    expect(o.canCancel).toBe(true);
    expect(o.rescheduleBlock).toBe("state");
  });

  it("blocks visits that have started or finished", () => {
    expect(patientChangeOptions(DEFAULT_VISIT_POLICY, visit(-1), 0, NOW).cancelBlock).toBe("state");
    expect(patientChangeOptions(DEFAULT_VISIT_POLICY, visit(48, { status: "COMPLETED" }), 0, NOW).canCancel).toBe(false);
  });
});

describe("cleanVisitPolicy", () => {
  it("accepts valid values and rejects out-of-range ones", () => {
    expect(cleanVisitPolicy(DEFAULT_VISIT_POLICY, { lateRefundPercent: 25, patientCanCancel: false })).toMatchObject({
      lateRefundPercent: 25,
      patientCanCancel: false,
    });
    expect(() => cleanVisitPolicy(DEFAULT_VISIT_POLICY, { lateRefundPercent: 120 })).toThrow();
    expect(() => cleanVisitPolicy(DEFAULT_VISIT_POLICY, { changeCutoffHours: -1 })).toThrow();
  });
});

describe("refundVisit", () => {
  function fakeDb(payments: unknown[]) {
    const calls: { refund: unknown[]; payment: unknown[]; appointment: unknown[]; audit: unknown[] } = { refund: [], payment: [], appointment: [], audit: [] };
    const db = {
      payment: {
        findMany: async () => payments,
        update: async (a: unknown) => calls.payment.push(a),
      },
      refund: { create: async (a: unknown) => calls.refund.push(a) },
      appointment: { update: async (a: unknown) => calls.appointment.push(a) },
      auditLog: { create: async (a: unknown) => calls.audit.push(a) },
    };
    return { db: db as never, calls };
  }
  const provider = (fail = false) =>
    ({
      createRefund: async () => {
        if (fail) throw new Error("gateway down");
        return { providerRefundId: "rf_1", status: "processed" };
      },
    }) as never;

  it("refunds the given share of what is still held", async () => {
    const { db, calls } = fakeDb([{ id: "p1", amountPaise: 60000, providerPaymentId: "pay_1", refunds: [{ amountPaise: 10000 }] }]);
    const out = await refundVisit(db, "a1", 50, "u1", "Cancelled", provider());
    expect(out.refundedPaise).toBe(25000);
    expect((calls.appointment[0] as { data: { paymentStatus: string } }).data.paymentStatus).toBe("PARTIALLY_REFUNDED");
  });

  it("marks the visit refund-pending when the gateway fails", async () => {
    const { db, calls } = fakeDb([{ id: "p1", amountPaise: 60000, providerPaymentId: "pay_1", refunds: [] }]);
    const out = await refundVisit(db, "a1", 100, "u1", "Cancelled", provider(true));
    expect(out.failed).toBe(true);
    expect((calls.appointment[0] as { data: { paymentStatus: string } }).data.paymentStatus).toBe("REFUND_PENDING");
  });

  it("does nothing for 0% or unpaid visits", async () => {
    const { db } = fakeDb([]);
    expect((await refundVisit(db, "a1", 0, "u1", "x", provider())).refundedPaise).toBe(0);
    expect((await refundVisit(db, "a1", 100, "u1", "x", provider())).refundedPaise).toBe(0);
  });
});

describe("collectOnline", () => {
  it("follows the payment mode and the patient's choice", async () => {
    const { collectOnline } = await import("./changes");
    expect(collectOnline("ONLINE", "in_hand", true)).toBe(true);
    expect(collectOnline("IN_HAND", "online", true)).toBe(false);
    expect(collectOnline("ONLINE_OR_IN_HAND", undefined, true)).toBe(true);
    expect(collectOnline("ONLINE_OR_IN_HAND", "in_hand", true)).toBe(false);
    // Gateway down: never block the booking.
    expect(collectOnline("ONLINE", undefined, false)).toBe(false);
  });
});
