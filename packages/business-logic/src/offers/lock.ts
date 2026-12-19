import type { Prisma, PrismaClient } from "@docbook/database";

export type Tx = Prisma.TransactionClient;

/**
 * Transaction-scoped Postgres advisory lock: everything inside `fn` that
 * counts and then writes (limits, balances) runs one caller at a time per key.
 */
export async function lockKey(tx: Tx, key: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
}

export function withLock<T>(db: PrismaClient, keys: string[], fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.$transaction(async (tx) => {
    // Fixed order (as given) so two callers never wait on each other in a cycle.
    for (const k of keys) await lockKey(tx, k);
    return fn(tx);
  });
}

export const creditLockKey = (userId: string) => `credit:${userId}`;
export const couponLockKey = (couponId: string) => `coupon:${couponId}`;
export const carePlanLockKey = (subscriptionId: string) => `careplan:${subscriptionId}`;

export function isUniqueViolation(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && (error as { code?: string }).code === "P2002");
}
