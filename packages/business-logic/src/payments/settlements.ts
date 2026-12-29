import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getSystemSetting } from "../settings/service";
import { requireOwnedClinic } from "../clinics/service";
import { encryptField, last4 } from "../security/field-crypto";

/**
 * Provider payouts. Online appointment payments are collected by the platform
 * and paid out to the doctor or clinic, less the platform fee, GST on that fee
 * and refunds. A payment belongs to the clinic when the visit was booked at a
 * clinic (branch or association), otherwise to the doctor (same rule as the
 * clinic summaries in engagement/clinic-ops.ts).
 */

export type PayeeKind = "DOCTOR" | "CLINIC";
export type SettlementStatusValue = "DRAFT" | "APPROVED" | "PAID" | "ON_HOLD";

export const GST_ON_FEE_DEFAULT_PERCENT = 18;
export const GST_ON_FEE_CHOICES = [0, 5, 12, 18] as const;

const SETTLEABLE = ["PAID", "PARTIALLY_REFUNDED"] as const;

/* ---------------- Pure helpers (unit tested) ---------------- */

export type PayeeRef = { kind: PayeeKind; id: string };

export function payeeFor(appt: {
  doctorProfileId: string;
  clinicBranch?: { clinicId: string } | null;
  association?: { clinicId: string } | null;
}): PayeeRef {
  const clinicId = appt.clinicBranch?.clinicId ?? appt.association?.clinicId ?? null;
  return clinicId ? { kind: "CLINIC", id: clinicId } : { kind: "DOCTOR", id: appt.doctorProfileId };
}

export type SettleablePayment = {
  amountPaise: number;
  platformFeePaise: number;
  discountPaise: number;
  creditPaise: number;
  refunds: { amountPaise: number }[];
};

/**
 * What one payment adds to a payout. Coupons and referral credit are funded
 * by the platform, so the provider's gross is the list price (as on the
 * doctor's earnings page). Processed refunds come off the provider's side.
 */
export function paymentShare(p: SettleablePayment) {
  const grossPaise = p.amountPaise + p.discountPaise + p.creditPaise;
  const refundsPaise = p.refunds.reduce((s, r) => s + r.amountPaise, 0);
  return { grossPaise, platformFeePaise: p.platformFeePaise, refundsPaise };
}

export function gstOnFee(feePaise: number, percent: number): number {
  return Math.round((feePaise * percent) / 100);
}

export type SettlementTotals = {
  paymentCount: number;
  grossPaise: number;
  platformFeePaise: number;
  gstOnFeePaise: number;
  refundsPaise: number;
  netPaise: number;
};

/** Totals for a set of payments. GST is worked out once on the total fee. */
export function settlementTotals(payments: SettleablePayment[], gstPercent: number): SettlementTotals {
  let gross = 0;
  let fee = 0;
  let refunds = 0;
  for (const p of payments) {
    const s = paymentShare(p);
    gross += s.grossPaise;
    fee += s.platformFeePaise;
    refunds += s.refundsPaise;
  }
  const gst = gstOnFee(fee, gstPercent);
  return {
    paymentCount: payments.length,
    grossPaise: gross,
    platformFeePaise: fee,
    gstOnFeePaise: gst,
    refundsPaise: refunds,
    netPaise: gross - fee - gst - refunds,
  };
}

export function parseGstPercent(raw: string | null | undefined): number {
  if (raw == null || raw.trim() === "") return GST_ON_FEE_DEFAULT_PERCENT;
  const n = Number(raw);
  return (GST_ON_FEE_CHOICES as readonly number[]).includes(n) ? n : GST_ON_FEE_DEFAULT_PERCENT;
}

const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const UPI_RE = /^[\w.-]+@[\w]+$/;
const ACCOUNT_RE = /^\d{9,18}$/;

export type PayoutAccountInput = {
  accountName: string;
  /** Leave empty to keep the saved number. */
  accountNumber?: string | null;
  ifsc?: string | null;
  upiId?: string | null;
};

export type CleanPayoutAccount = {
  accountName: string;
  accountNumber: string | null;
  ifsc: string | null;
  upiId: string | null;
};

/** Validate and tidy a payout account form. Throws with a plain message. */
export function cleanPayoutAccount(input: PayoutAccountInput, hasSavedNumber = false): CleanPayoutAccount {
  const accountName = input.accountName?.trim().replace(/\s+/g, " ") ?? "";
  if (accountName.length < 2 || accountName.length > 120) {
    throw new AuthorizationError("VALIDATION_ERROR", "Enter the account holder's name.", 400);
  }
  const accountNumber = input.accountNumber?.replace(/[\s-]/g, "") || null;
  if (accountNumber && !ACCOUNT_RE.test(accountNumber)) {
    throw new AuthorizationError("VALIDATION_ERROR", "Account number should be 9 to 18 digits.", 400);
  }
  const ifsc = input.ifsc?.trim().toUpperCase() || null;
  if (ifsc && !IFSC_RE.test(ifsc)) {
    throw new AuthorizationError("VALIDATION_ERROR", "IFSC looks wrong. It is 11 characters, like HDFC0001234.", 400);
  }
  const upiId = input.upiId?.trim() || null;
  if (upiId && !UPI_RE.test(upiId)) {
    throw new AuthorizationError("VALIDATION_ERROR", "UPI ID looks wrong. It is like name@bank.", 400);
  }
  if (accountNumber && !ifsc) {
    throw new AuthorizationError("VALIDATION_ERROR", "Add the IFSC for this bank account.", 400);
  }
  // An IFSC on its own keeps the saved number; with none saved it needs one.
  if (ifsc && !accountNumber && !hasSavedNumber) {
    throw new AuthorizationError("VALIDATION_ERROR", "Add the account number for this IFSC.", 400);
  }
  if (!ifsc && !upiId) {
    throw new AuthorizationError("VALIDATION_ERROR", "Add a bank account (number and IFSC) or a UPI ID.", 400);
  }
  return { accountName, accountNumber, ifsc, upiId };
}

const TRANSITIONS: Record<SettlementStatusValue, SettlementStatusValue[]> = {
  DRAFT: ["APPROVED", "ON_HOLD"],
  APPROVED: ["PAID", "ON_HOLD", "DRAFT"],
  ON_HOLD: ["APPROVED", "DRAFT"],
  PAID: [],
};

export function canMoveSettlement(from: SettlementStatusValue, to: SettlementStatusValue): boolean {
  return TRANSITIONS[from].includes(to);
}

function csvCell(v: string | number | null | undefined): string {
  if (v == null) return "";
  const s = String(v);
  // Neutralise spreadsheet formulas as well as quoting.
  const safe = /^[=+\-@]/.test(s) && typeof v === "string" ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function toCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  return [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\n") + "\n";
}

const rupees = (paise: number) => (paise / 100).toFixed(2);

/* ---------------- Database ---------------- */

export async function payoutGstPercent(db: PrismaClient): Promise<number> {
  const s = await getSystemSetting(db, "payouts.gst_on_fee_percent");
  return parseGstPercent(s.value);
}

export async function payoutScheduleNote(db: PrismaClient): Promise<string | null> {
  const s = await getSystemSetting(db, "payouts.schedule_note");
  return s.value;
}

export type SettlementPeriod = { from: Date; to: Date };

function checkPeriod(p: SettlementPeriod) {
  if (!(p.from instanceof Date) || Number.isNaN(p.from.getTime()) || Number.isNaN(p.to.getTime()) || p.to <= p.from) {
    throw new AuthorizationError("VALIDATION_ERROR", "Choose a period whose end is after its start.", 400);
  }
  if (p.to.getTime() - p.from.getTime() > 370 * 86_400_000) {
    throw new AuthorizationError("VALIDATION_ERROR", "Choose a period of a year or less.", 400);
  }
}

type Db = Pick<PrismaClient, "payment">;

async function unsettledPayments(db: Db, p: SettlementPeriod) {
  return db.payment.findMany({
    where: {
      purpose: "APPOINTMENT",
      status: { in: [...SETTLEABLE] },
      settlementId: null,
      paidAt: { gte: p.from, lt: p.to },
      appointmentId: { not: null },
    },
    select: {
      id: true,
      amountPaise: true,
      platformFeePaise: true,
      discountPaise: true,
      creditPaise: true,
      refunds: { where: { status: "PROCESSED" }, select: { amountPaise: true } },
      appointment: {
        select: {
          doctorProfileId: true,
          clinicBranch: { select: { clinicId: true } },
          association: { select: { clinicId: true } },
        },
      },
    },
  });
}

type Group = PayeeRef & { paymentIds: string[]; totals: SettlementTotals };

function groupByPayee(rows: Awaited<ReturnType<typeof unsettledPayments>>, gstPercent: number): Group[] {
  const map = new Map<string, { ref: PayeeRef; rows: typeof rows }>();
  for (const r of rows) {
    if (!r.appointment) continue;
    const ref = payeeFor(r.appointment);
    const key = `${ref.kind}:${ref.id}`;
    const g = map.get(key) ?? { ref, rows: [] };
    g.rows.push(r);
    map.set(key, g);
  }
  return [...map.values()].map((g) => ({
    ...g.ref,
    paymentIds: g.rows.map((r) => r.id),
    totals: settlementTotals(g.rows, gstPercent),
  }));
}

type PayeeInfo = { name: string; account: PayoutAccountView | null };

export type PayoutAccountView = {
  accountName: string;
  accountLast4: string | null;
  ifsc: string | null;
  upiId: string | null;
  verifiedAt: string | null;
  updatedAt: string;
};

function accountView(a: {
  accountName: string;
  accountLast4: string | null;
  ifsc: string | null;
  upiId: string | null;
  verifiedAt: Date | null;
  updatedAt: Date;
}): PayoutAccountView {
  return {
    accountName: a.accountName,
    accountLast4: a.accountLast4,
    ifsc: a.ifsc,
    upiId: a.upiId,
    verifiedAt: a.verifiedAt?.toISOString() ?? null,
    updatedAt: a.updatedAt.toISOString(),
  };
}

async function payeeInfo(db: PrismaClient, refs: PayeeRef[]): Promise<Map<string, PayeeInfo>> {
  const doctorIds = [...new Set(refs.filter((r) => r.kind === "DOCTOR").map((r) => r.id))];
  const clinicIds = [...new Set(refs.filter((r) => r.kind === "CLINIC").map((r) => r.id))];
  const [doctors, clinics, accounts] = await Promise.all([
    doctorIds.length
      ? db.doctorProfile.findMany({
          where: { id: { in: doctorIds } },
          select: { id: true, displayName: true, user: { select: { name: true } } },
        })
      : [],
    clinicIds.length ? db.clinic.findMany({ where: { id: { in: clinicIds } }, select: { id: true, name: true } }) : [],
    doctorIds.length + clinicIds.length
      ? db.payoutAccount.findMany({
          where: { OR: [{ doctorProfileId: { in: doctorIds } }, { clinicId: { in: clinicIds } }] },
        })
      : [],
  ]);
  const out = new Map<string, PayeeInfo>();
  for (const d of doctors) {
    const acc = accounts.find((a) => a.doctorProfileId === d.id);
    out.set(`DOCTOR:${d.id}`, { name: d.displayName?.trim() || d.user.name || "Doctor", account: acc ? accountView(acc) : null });
  }
  for (const c of clinics) {
    const acc = accounts.find((a) => a.clinicId === c.id);
    out.set(`CLINIC:${c.id}`, { name: c.name, account: acc ? accountView(acc) : null });
  }
  return out;
}

export type SettlementPreviewRow = PayeeRef & SettlementTotals & { name: string; account: PayoutAccountView | null };

/** Per payee: online visit payments in the period that are not in a payout yet. */
export async function previewSettlements(db: PrismaClient, period: SettlementPeriod) {
  checkPeriod(period);
  const [rows, gstPercent] = await Promise.all([unsettledPayments(db, period), payoutGstPercent(db)]);
  const groups = groupByPayee(rows, gstPercent);
  const info = await payeeInfo(db, groups);
  const payees: SettlementPreviewRow[] = groups
    .map((g) => {
      const i = info.get(`${g.kind}:${g.id}`);
      return { kind: g.kind, id: g.id, ...g.totals, name: i?.name ?? "Unknown", account: i?.account ?? null };
    })
    .sort((a, b) => b.netPaise - a.netPaise);
  return { gstPercent, payees };
}

/** Create one DRAFT payout per payee and link its payments. Safe to repeat. */
export async function createSettlements(
  db: PrismaClient,
  input: SettlementPeriod & { actorUserId: string },
): Promise<{ created: number; payments: number }> {
  checkPeriod(input);
  const gstPercent = await payoutGstPercent(db);
  return db.$transaction(async (tx) => {
    const rows = await unsettledPayments(tx, input);
    const groups = groupByPayee(rows, gstPercent);
    let payments = 0;
    for (const g of groups) {
      const s = await tx.providerSettlement.create({
        data: {
          payeeKind: g.kind,
          doctorProfileId: g.kind === "DOCTOR" ? g.id : null,
          clinicId: g.kind === "CLINIC" ? g.id : null,
          periodStart: input.from,
          periodEnd: input.to,
          ...g.totals,
          status: "DRAFT",
          createdById: input.actorUserId,
        },
      });
      // Only claim payments that are still free: a parallel run cannot link twice.
      const linked = await tx.payment.updateMany({
        where: { id: { in: g.paymentIds }, settlementId: null },
        data: { settlementId: s.id },
      });
      if (linked.count !== g.paymentIds.length) {
        throw new AuthorizationError("SETTLEMENT_CONFLICT", "Some payments were just added to another payout. Try again.", 409);
      }
      payments += linked.count;
    }
    return { created: groups.length, payments };
  });
}

export async function setSettlementStatus(
  db: PrismaClient,
  input: { id: string; status: SettlementStatusValue; reference?: string | null; note?: string | null; actorUserId: string },
) {
  const s = await db.providerSettlement.findUnique({ where: { id: input.id } });
  if (!s) throw new AuthorizationError("NOT_FOUND", "Payout not found.", 404);
  if (!canMoveSettlement(s.status, input.status)) {
    throw new AuthorizationError("INVALID_STATUS", `A ${s.status.toLowerCase().replace("_", " ")} payout cannot move to ${input.status.toLowerCase().replace("_", " ")}.`, 409);
  }
  const reference = input.reference?.trim().slice(0, 80) || null;
  const note = input.note?.trim().slice(0, 500) || null;
  if (input.status === "PAID" && !reference) {
    throw new AuthorizationError("VALIDATION_ERROR", "Add the bank or UPI reference for this payout.", 400);
  }
  if (input.status === "ON_HOLD" && !note) {
    throw new AuthorizationError("VALIDATION_ERROR", "Add a short note on why this payout is on hold.", 400);
  }
  const updated = await db.providerSettlement.updateMany({
    where: { id: s.id, status: s.status },
    data: {
      status: input.status,
      ...(input.status === "PAID" ? { reference, paidAt: new Date() } : {}),
      ...(input.status === "ON_HOLD" ? { note } : {}),
      ...(input.status === "APPROVED" && note ? { note } : {}),
    },
  });
  if (updated.count !== 1) throw new AuthorizationError("SETTLEMENT_CONFLICT", "This payout just changed. Reload and try again.", 409);
  return db.providerSettlement.findUniqueOrThrow({ where: { id: s.id } });
}

/** Remove a draft or held payout and free its payments for the next run. */
export async function discardSettlement(db: PrismaClient, id: string) {
  return db.$transaction(async (tx) => {
    const s = await tx.providerSettlement.findUnique({ where: { id } });
    if (!s) throw new AuthorizationError("NOT_FOUND", "Payout not found.", 404);
    if (s.status !== "DRAFT" && s.status !== "ON_HOLD") {
      throw new AuthorizationError("INVALID_STATUS", "Only draft or held payouts can be removed.", 409);
    }
    await tx.payment.updateMany({ where: { settlementId: id }, data: { settlementId: null } });
    await tx.providerSettlement.delete({ where: { id } });
    return { ok: true };
  });
}

export type SettlementView = {
  id: string;
  payeeKind: PayeeKind;
  payeeId: string;
  name: string;
  account: PayoutAccountView | null;
  periodStart: string;
  periodEnd: string;
  status: SettlementStatusValue;
  reference: string | null;
  note: string | null;
  paidAt: string | null;
  createdAt: string;
} & SettlementTotals;

type SettlementRow = Awaited<ReturnType<PrismaClient["providerSettlement"]["findMany"]>>[number];

async function toViews(db: PrismaClient, rows: SettlementRow[]): Promise<SettlementView[]> {
  const refs: PayeeRef[] = rows.map((r) => ({
    kind: r.payeeKind as PayeeKind,
    id: (r.payeeKind === "CLINIC" ? r.clinicId : r.doctorProfileId) ?? "",
  }));
  const info = await payeeInfo(db, refs);
  return rows.map((r, i) => {
    const ref = refs[i]!;
    const p = info.get(`${ref.kind}:${ref.id}`);
    return {
      id: r.id,
      payeeKind: ref.kind,
      payeeId: ref.id,
      name: p?.name ?? "Unknown",
      account: p?.account ?? null,
      periodStart: r.periodStart.toISOString(),
      periodEnd: r.periodEnd.toISOString(),
      status: r.status,
      reference: r.reference,
      note: r.note,
      paidAt: r.paidAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
      paymentCount: r.paymentCount,
      grossPaise: r.grossPaise,
      platformFeePaise: r.platformFeePaise,
      gstOnFeePaise: r.gstOnFeePaise,
      refundsPaise: r.refundsPaise,
      netPaise: r.netPaise,
    };
  });
}

export async function listSettlements(db: PrismaClient, opts: { status?: SettlementStatusValue | null; take?: number } = {}) {
  const rows = await db.providerSettlement.findMany({
    where: opts.status ? { status: opts.status } : {},
    orderBy: [{ createdAt: "desc" }],
    take: Math.min(Math.max(opts.take ?? 1000, 1), 1000),
  });
  return toViews(db, rows);
}

export async function listSettlementsByIds(db: PrismaClient, ids: string[]) {
  const rows = await db.providerSettlement.findMany({ where: { id: { in: ids } }, orderBy: { createdAt: "desc" } });
  return toViews(db, rows);
}

export async function providerSettlements(db: PrismaClient, payee: PayeeRef, take = 50) {
  const rows = await db.providerSettlement.findMany({
    where: payee.kind === "CLINIC" ? { clinicId: payee.id } : { doctorProfileId: payee.id, payeeKind: "DOCTOR" },
    orderBy: { periodStart: "desc" },
    take,
  });
  return toViews(db, rows);
}

/** Bank upload file: account number shows its last 4 only. */
export function settlementsBankCsv(rows: SettlementView[]): string {
  return toCsv(
    ["Payee", "Type", "Account name", "Account last 4", "IFSC", "UPI ID", "Net (INR)", "Period start", "Period end", "Payout id"],
    rows.map((r) => [
      r.name,
      r.payeeKind === "CLINIC" ? "Clinic" : "Doctor",
      r.account?.accountName ?? "",
      r.account?.accountLast4 ?? "",
      r.account?.ifsc ?? "",
      r.account?.upiId ?? "",
      rupees(r.netPaise),
      r.periodStart.slice(0, 10),
      r.periodEnd.slice(0, 10),
      r.id,
    ]),
  );
}

/** A provider's own statement. */
export function settlementsStatementCsv(rows: SettlementView[]): string {
  return toCsv(
    ["Period start", "Period end", "Status", "Payments", "Gross (INR)", "Platform fee (INR)", "GST on fee (INR)", "Refunds (INR)", "Net (INR)", "Reference", "Paid on"],
    rows.map((r) => [
      r.periodStart.slice(0, 10),
      r.periodEnd.slice(0, 10),
      r.status,
      r.paymentCount,
      rupees(r.grossPaise),
      rupees(r.platformFeePaise),
      rupees(r.gstOnFeePaise),
      rupees(r.refundsPaise),
      rupees(r.netPaise),
      r.reference ?? "",
      r.paidAt?.slice(0, 10) ?? "",
    ]),
  );
}

/* ---------------- Payout accounts ---------------- */

export async function getPayoutAccount(db: PrismaClient, payee: PayeeRef): Promise<PayoutAccountView | null> {
  const a = await db.payoutAccount.findUnique({
    where: payee.kind === "CLINIC" ? { clinicId: payee.id } : { doctorProfileId: payee.id },
  });
  return a ? accountView(a) : null;
}

export async function upsertPayoutAccount(db: PrismaClient, payee: PayeeRef, input: PayoutAccountInput) {
  const where = payee.kind === "CLINIC" ? { clinicId: payee.id } : { doctorProfileId: payee.id };
  const existing = await db.payoutAccount.findUnique({ where });
  const clean = cleanPayoutAccount(input, Boolean(existing?.accountNumberEnc));
  // An IFSC with no number means "keep the saved number"; clearing both drops the bank side.
  const keepNumber = !clean.accountNumber && clean.ifsc && existing?.accountNumberEnc;
  const bank = clean.accountNumber
    ? { accountNumberEnc: encryptField(clean.accountNumber), accountLast4: last4(clean.accountNumber) }
    : keepNumber
      ? {}
      : { accountNumberEnc: null, accountLast4: null };
  const changed =
    !existing ||
    Boolean(clean.accountNumber) ||
    existing.ifsc !== clean.ifsc ||
    existing.upiId !== clean.upiId ||
    existing.accountName !== clean.accountName;
  const data = {
    accountName: clean.accountName,
    ifsc: clean.ifsc,
    upiId: clean.upiId,
    ...bank,
    // Any change needs a fresh check by the payouts team.
    ...(changed ? { verifiedAt: null } : {}),
  };
  const row = existing
    ? await db.payoutAccount.update({ where: { id: existing.id }, data })
    : await db.payoutAccount.create({ data: { payeeKind: payee.kind, ...where, ...data } });
  return accountView(row);
}

export async function markPayoutAccountVerified(db: PrismaClient, payee: PayeeRef) {
  const a = await db.payoutAccount.update({
    where: payee.kind === "CLINIC" ? { clinicId: payee.id } : { doctorProfileId: payee.id },
    data: { verifiedAt: new Date() },
  });
  return accountView(a);
}

/* ---------------- Who is asking ---------------- */

/** The signed-in doctor's payee reference. */
export async function doctorPayee(db: PrismaClient, userId: string): Promise<PayeeRef> {
  const d = await db.doctorProfile.findUnique({ where: { userId }, select: { id: true } });
  if (!d) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
  return { kind: "DOCTOR", id: d.id };
}

/** The signed-in clinic owner's payee reference (owners only, not staff). */
export async function clinicOwnerPayee(db: PrismaClient, userId: string): Promise<PayeeRef> {
  const c = await requireOwnedClinic(db, userId);
  return { kind: "CLINIC", id: c.id };
}

/** IST calendar days (to inclusive) as a [from, to) instant range. */
export function istDaysPeriod(fromDay: string, toDay: string): SettlementPeriod {
  const from = new Date(`${fromDay}T00:00:00+05:30`);
  const to = new Date(new Date(`${toDay}T00:00:00+05:30`).getTime() + 86_400_000);
  return { from, to };
}
