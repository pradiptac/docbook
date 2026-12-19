import type { Prisma, PrismaClient } from "@docbook/database";
import { creditLockKey, lockKey, withLock, type Tx } from "./lock";

type Db = PrismaClient | Tx;

type Allocation = { lotId: string; paise: number };

const liveLot = (userId: string, now: Date) =>
  ({
    userId,
    kind: "EARN",
    remainingPaise: { gt: 0 },
    OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
  }) satisfies Prisma.CreditLedgerEntryWhereInput;

/** Unspent, unexpired referral credit (paise). */
export async function creditBalance(db: Db, userId: string, now = new Date()): Promise<number> {
  const lots = await db.creditLedgerEntry.findMany({ where: liveLot(userId, now), select: { remainingPaise: true } });
  return lots.reduce((s, l) => s + l.remainingPaise, 0);
}

/** Add a credit lot (EARN). */
export async function earnCredit(
  tx: Db,
  input: { userId: string; amountPaise: number; expiresAt: Date | null; referralId?: string | null; note: string },
) {
  if (input.amountPaise <= 0) return null;
  return tx.creditLedgerEntry.create({
    data: {
      userId: input.userId,
      kind: "EARN",
      amountPaise: input.amountPaise,
      remainingPaise: input.amountPaise,
      expiresAt: input.expiresAt,
      referralId: input.referralId ?? null,
      note: input.note,
    },
  });
}

/**
 * Spend up to `maxPaise` from the soonest-expiring lots. Call inside a
 * transaction that holds the user's credit lock. Returns what was spent.
 */
export async function spendCredit(
  tx: Tx,
  input: { userId: string; paymentId: string; maxPaise: number; note: string },
  now = new Date(),
): Promise<number> {
  if (input.maxPaise <= 0) return 0;
  const lots = await tx.creditLedgerEntry.findMany({
    where: liveLot(input.userId, now),
    orderBy: [{ expiresAt: "asc" }, { createdAt: "asc" }],
    select: { id: true, remainingPaise: true },
  });
  let left = input.maxPaise;
  const allocations: Allocation[] = [];
  for (const lot of lots) {
    if (left <= 0) break;
    const take = Math.min(left, lot.remainingPaise);
    if (take <= 0) continue;
    await tx.creditLedgerEntry.update({ where: { id: lot.id }, data: { remainingPaise: lot.remainingPaise - take } });
    allocations.push({ lotId: lot.id, paise: take });
    left -= take;
  }
  const spent = input.maxPaise - left;
  if (spent > 0) {
    await tx.creditLedgerEntry.create({
      data: {
        userId: input.userId,
        kind: "SPEND",
        amountPaise: -spent,
        paymentId: input.paymentId,
        allocations: allocations as unknown as Prisma.InputJsonValue,
        note: input.note,
      },
    });
  }
  return spent;
}

/**
 * Put a payment's spent credit back (payment failed, expired or refunded).
 * Idempotent: the spend row is claimed once. Lots that have since expired
 * are restored too and the next expiry sweep closes them.
 */
export async function restoreCreditSpend(db: PrismaClient, paymentId: string, reason: string, now = new Date()): Promise<number> {
  const spend = await db.creditLedgerEntry.findFirst({ where: { paymentId, kind: "SPEND", reversedAt: null } });
  if (!spend) return 0;
  return withLock(db, [creditLockKey(spend.userId)], async (tx) => {
    const claimed = await tx.creditLedgerEntry.updateMany({ where: { id: spend.id, reversedAt: null }, data: { reversedAt: now } });
    if (claimed.count !== 1) return 0;
    const allocations = (Array.isArray(spend.allocations) ? spend.allocations : []) as Allocation[];
    for (const a of allocations) {
      const lot = await tx.creditLedgerEntry.findUnique({ where: { id: a.lotId }, select: { remainingPaise: true } });
      if (lot) await tx.creditLedgerEntry.update({ where: { id: a.lotId }, data: { remainingPaise: lot.remainingPaise + a.paise } });
    }
    const amount = -spend.amountPaise;
    await tx.creditLedgerEntry.create({
      data: { userId: spend.userId, kind: "REVERSE", amountPaise: amount, paymentId, note: reason },
    });
    return amount;
  });
}

/** Take back what is left of the credit a referral earned (its visit was refunded). */
export async function clawbackReferralCredit(db: PrismaClient, referralId: string, reason: string): Promise<number> {
  const lots = await db.creditLedgerEntry.findMany({ where: { referralId, kind: "EARN" }, select: { id: true, userId: true } });
  let total = 0;
  for (const l of lots) {
    total += await withLock(db, [creditLockKey(l.userId)], async (tx) => {
      const lot = await tx.creditLedgerEntry.findUnique({ where: { id: l.id }, select: { remainingPaise: true } });
      const left = lot?.remainingPaise ?? 0;
      if (left <= 0) return 0;
      await tx.creditLedgerEntry.update({ where: { id: l.id }, data: { remainingPaise: 0 } });
      await tx.creditLedgerEntry.create({
        data: { userId: l.userId, kind: "REVERSE", amountPaise: -left, referralId, note: reason },
      });
      return left;
    });
  }
  return total;
}

/** Sweep: close expired lots with an EXPIRE row for what was left. */
export async function expireCredits(db: PrismaClient, now = new Date()): Promise<{ lots: number; paise: number }> {
  const due = await db.creditLedgerEntry.findMany({
    where: { kind: "EARN", remainingPaise: { gt: 0 }, expiresAt: { lte: now } },
    select: { id: true, userId: true },
    take: 500,
  });
  let paise = 0;
  let lots = 0;
  for (const d of due) {
    const done = await withLock(db, [creditLockKey(d.userId)], async (tx) => {
      const lot = await tx.creditLedgerEntry.findUnique({ where: { id: d.id }, select: { remainingPaise: true, expiresAt: true } });
      if (!lot || lot.remainingPaise <= 0 || !lot.expiresAt || lot.expiresAt > now) return 0;
      await tx.creditLedgerEntry.update({ where: { id: d.id }, data: { remainingPaise: 0 } });
      await tx.creditLedgerEntry.create({
        data: { userId: d.userId, kind: "EXPIRE", amountPaise: -lot.remainingPaise, note: "Credit expired." },
      });
      return lot.remainingPaise;
    });
    if (done > 0) {
      lots += 1;
      paise += done;
    }
  }
  return { lots, paise };
}

export type CreditLedgerItem = {
  id: string;
  kind: "EARN" | "SPEND" | "EXPIRE" | "REVERSE";
  amountPaise: number;
  note: string | null;
  expiresAt: string | null;
  createdAt: string;
};

/** The patient's wallet: balance, soonest expiry and recent ledger rows. */
export async function getCreditWallet(db: PrismaClient, userId: string, now = new Date()) {
  const [lots, rows] = await Promise.all([
    db.creditLedgerEntry.findMany({
      where: liveLot(userId, now),
      orderBy: { expiresAt: "asc" },
      select: { remainingPaise: true, expiresAt: true },
    }),
    db.creditLedgerEntry.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 50 }),
  ]);
  const balancePaise = lots.reduce((s, l) => s + l.remainingPaise, 0);
  const next = lots.find((l) => l.expiresAt);
  return {
    balancePaise,
    nextExpiry: next?.expiresAt ? { at: next.expiresAt.toISOString(), paise: next.remainingPaise } : null,
    ledger: rows.map(
      (r): CreditLedgerItem => ({
        id: r.id,
        kind: r.kind,
        amountPaise: r.amountPaise,
        note: r.note,
        expiresAt: r.expiresAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
      }),
    ),
  };
}
