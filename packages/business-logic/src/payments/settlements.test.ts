import { describe, expect, it } from "vitest";
import {
  canMoveSettlement,
  cleanPayoutAccount,
  gstOnFee,
  parseGstPercent,
  payeeFor,
  paymentShare,
  settlementTotals,
  settlementsBankCsv,
  type SettlementView,
} from "./settlements";

const pay = (amount: number, fee: number, extra: Partial<{ discount: number; credit: number; refunds: number[] }> = {}) => ({
  amountPaise: amount,
  platformFeePaise: fee,
  discountPaise: extra.discount ?? 0,
  creditPaise: extra.credit ?? 0,
  refunds: (extra.refunds ?? []).map((amountPaise) => ({ amountPaise })),
});

describe("payee rule", () => {
  it("goes to the clinic for branch or association bookings", () => {
    expect(payeeFor({ doctorProfileId: "d1", clinicBranch: { clinicId: "c1" } })).toEqual({ kind: "CLINIC", id: "c1" });
    expect(payeeFor({ doctorProfileId: "d1", association: { clinicId: "c2" } })).toEqual({ kind: "CLINIC", id: "c2" });
  });
  it("goes to the doctor otherwise", () => {
    expect(payeeFor({ doctorProfileId: "d1", clinicBranch: null, association: null })).toEqual({ kind: "DOCTOR", id: "d1" });
  });
});

describe("settlement maths", () => {
  it("counts coupon and credit as platform-funded gross", () => {
    expect(paymentShare(pay(40_000, 2_000, { discount: 5_000, credit: 5_000, refunds: [1_000] }))).toEqual({
      grossPaise: 50_000,
      platformFeePaise: 2_000,
      refundsPaise: 1_000,
    });
  });

  it("nets fee, GST on fee and refunds", () => {
    const t = settlementTotals([pay(50_000, 2_500), pay(30_000, 1_500, { refunds: [10_000] })], 18);
    expect(t).toEqual({
      paymentCount: 2,
      grossPaise: 80_000,
      platformFeePaise: 4_000,
      gstOnFeePaise: 720,
      refundsPaise: 10_000,
      netPaise: 80_000 - 4_000 - 720 - 10_000,
    });
  });

  it("rounds GST to whole paise", () => {
    expect(gstOnFee(333, 18)).toBe(60);
    expect(gstOnFee(1_000, 0)).toBe(0);
    expect(gstOnFee(1_000, 5)).toBe(50);
  });

  it("is zero for no payments", () => {
    expect(settlementTotals([], 18).netPaise).toBe(0);
  });

  it("reads the GST setting with an 18% default", () => {
    expect(parseGstPercent(null)).toBe(18);
    expect(parseGstPercent("")).toBe(18);
    expect(parseGstPercent("12")).toBe(12);
    expect(parseGstPercent("0")).toBe(0);
    expect(parseGstPercent("7")).toBe(18);
  });
});

describe("payout account validation", () => {
  it("accepts a bank account and tidies it", () => {
    expect(cleanPayoutAccount({ accountName: "  Asha  Rao ", accountNumber: "1234 5678 9012", ifsc: "hdfc0001234" })).toEqual({
      accountName: "Asha Rao",
      accountNumber: "123456789012",
      ifsc: "HDFC0001234",
      upiId: null,
    });
  });
  it("accepts UPI only", () => {
    expect(cleanPayoutAccount({ accountName: "Asha", upiId: "asha.rao@okhdfc" }).upiId).toBe("asha.rao@okhdfc");
  });
  it("rejects a bad IFSC", () => {
    expect(() => cleanPayoutAccount({ accountName: "Asha", accountNumber: "123456789", ifsc: "HDFC1001234" })).toThrow(/IFSC/);
    expect(() => cleanPayoutAccount({ accountName: "Asha", accountNumber: "123456789", ifsc: "HDF0001234" })).toThrow(/IFSC/);
  });
  it("rejects a bad UPI ID", () => {
    expect(() => cleanPayoutAccount({ accountName: "Asha", upiId: "asha" })).toThrow(/UPI/);
    expect(() => cleanPayoutAccount({ accountName: "Asha", upiId: "a b@ok" })).toThrow(/UPI/);
  });
  it("needs a number with the IFSC unless one is saved", () => {
    expect(() => cleanPayoutAccount({ accountName: "Asha", ifsc: "SBIN0000001" })).toThrow(/account number/);
    expect(cleanPayoutAccount({ accountName: "Asha", ifsc: "SBIN0000001" }, true).accountNumber).toBeNull();
    expect(() => cleanPayoutAccount({ accountName: "Asha", accountNumber: "123456789" })).toThrow(/IFSC/);
  });
  it("needs a bank account or UPI", () => {
    expect(() => cleanPayoutAccount({ accountName: "Asha" })).toThrow(/bank account/);
  });
  it("rejects a short account number", () => {
    expect(() => cleanPayoutAccount({ accountName: "Asha", accountNumber: "1234", ifsc: "SBIN0000001" })).toThrow(/9 to 18/);
  });
});

describe("status changes", () => {
  it("follows draft, approved, paid", () => {
    expect(canMoveSettlement("DRAFT", "APPROVED")).toBe(true);
    expect(canMoveSettlement("APPROVED", "PAID")).toBe(true);
    expect(canMoveSettlement("DRAFT", "PAID")).toBe(false);
    expect(canMoveSettlement("PAID", "ON_HOLD")).toBe(false);
    expect(canMoveSettlement("ON_HOLD", "APPROVED")).toBe(true);
  });
});

describe("bank CSV", () => {
  it("shows the last 4 only and neutralises formulas", () => {
    const row: SettlementView = {
      id: "s1",
      payeeKind: "DOCTOR",
      payeeId: "d1",
      name: "=Dr Evil",
      account: { accountName: "Asha, Rao", accountLast4: "9012", ifsc: "HDFC0001234", upiId: null, verifiedAt: null, updatedAt: "" },
      periodStart: "2026-12-01T00:00:00.000Z",
      periodEnd: "2026-12-08T00:00:00.000Z",
      status: "APPROVED",
      reference: null,
      note: null,
      paidAt: null,
      createdAt: "",
      paymentCount: 1,
      grossPaise: 100_00,
      platformFeePaise: 0,
      gstOnFeePaise: 0,
      refundsPaise: 0,
      netPaise: 123_45,
    };
    const csv = settlementsBankCsv([row]);
    expect(csv).toContain("'=Dr Evil");
    expect(csv).toContain('"Asha, Rao",9012,HDFC0001234,,123.45');
  });
});
