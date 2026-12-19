import { randomInt } from "node:crypto";
import type { PrismaClient } from "@docbook/database";
import { referralCodeSchema } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { notifyUser } from "../engagement/inbox";
import { addDays, getOffersConfig } from "./config";
import { hasPaidVisit } from "./coupons";
import { clawbackReferralCredit, earnCredit, getCreditWallet } from "./credits";
import { creditLockKey, isUniqueViolation, withLock } from "./lock";

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

/** No 0/O or 1/I, so codes read aloud and typed cleanly. */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
/** Invite codes only work on accounts this new. */
export const REFERRAL_CLAIM_WINDOW_DAYS = 14;

export function newReferralCode(): string {
  let s = "";
  for (let i = 0; i < 8; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return s;
}

/** Last 10 digits of a phone, so +91 / 0 prefixes compare equal. */
export function phoneKey(phone: string | null | undefined): string | null {
  const d = (phone ?? "").replace(/\D/g, "");
  return d.length >= 10 ? d.slice(-10) : null;
}

export async function getOrCreateReferralCode(db: PrismaClient, userId: string): Promise<string> {
  const existing = await db.referralCode.findUnique({ where: { userId } });
  if (existing) return existing.code;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const row = await db.referralCode.create({ data: { userId, code: newReferralCode() } });
      return row.code;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await db.referralCode.findUnique({ where: { userId } });
      if (raced) return raced.code;
    }
  }
  fail("REFERRAL_CODE_FAILED", "Could not create your invite code. Try again.", 500);
}

/**
 * A new patient enters a friend's invite code (at sign-up or soon after).
 * Self-referral, an account that is not new, and a second code are refused.
 * The same phone as the inviter is recorded but never rewarded.
 */
export async function claimReferral(db: PrismaClient, inviteeUserId: string, rawCode: unknown, now = new Date()) {
  const parsed = referralCodeSchema.safeParse(rawCode);
  if (!parsed.success) fail("VALIDATION_ERROR", "Check the invite code.");
  const config = await getOffersConfig(db);
  if (!config.referralEnabled) fail("REFERRAL_OFF", "Invites aren't running right now.", 409);
  const code = await db.referralCode.findUnique({ where: { code: parsed.data }, select: { userId: true, code: true } });
  if (!code) fail("REFERRAL_NOT_FOUND", "That invite code isn't valid.", 404);
  if (code.userId === inviteeUserId) fail("SELF_REFERRAL", "You can't use your own invite code.", 400);
  const [invitee, inviter] = await Promise.all([
    db.user.findUnique({ where: { id: inviteeUserId }, select: { id: true, createdAt: true, phone: true } }),
    db.user.findUnique({ where: { id: code.userId }, select: { id: true, phone: true } }),
  ]);
  if (!invitee || !inviter) fail("REFERRAL_NOT_FOUND", "That invite code isn't valid.", 404);
  if (await db.referral.findUnique({ where: { inviteeUserId } })) fail("ALREADY_REFERRED", "You've already used an invite code.", 409);
  if (invitee.createdAt.getTime() < now.getTime() - REFERRAL_CLAIM_WINDOW_DAYS * 86_400_000 || (await hasPaidVisit(db, inviteeUserId))) {
    fail("NOT_NEW", "Invite codes are for new patients.", 409);
  }
  const samePhone = phoneKey(invitee.phone) != null && phoneKey(invitee.phone) === phoneKey(inviter.phone);
  try {
    const r = await db.referral.create({
      data: {
        inviterUserId: inviter.id,
        inviteeUserId,
        code: code.code,
        status: samePhone ? "BLOCKED" : "PENDING",
        blockedReason: samePhone ? "same_phone" : null,
      },
    });
    await db.auditLog.create({
      data: { actorId: inviteeUserId, action: "referral.claimed", entityType: "referral", entityId: r.id, metadata: { status: r.status } },
    });
    return { status: r.status };
  } catch (error) {
    if (isUniqueViolation(error)) fail("ALREADY_REFERRED", "You've already used an invite code.", 409);
    throw error;
  }
}

/**
 * After a visit completes: if this patient joined through an invite and this
 * is their first completed paid visit, both sides get the credit. The
 * referral row is claimed first, so the reward is paid once.
 */
export async function maybeRewardReferral(db: PrismaClient, inviteeUserId: string, now = new Date()): Promise<boolean> {
  const referral = await db.referral.findUnique({ where: { inviteeUserId } });
  if (!referral || referral.status !== "PENDING") return false;
  const config = await getOffersConfig(db);
  if (!config.referralEnabled || config.referralCreditPaise <= 0) return false;
  const payment = await db.payment.findFirst({
    where: {
      payerUserId: inviteeUserId,
      purpose: { in: ["APPOINTMENT", "INSTANT_CONSULT"] },
      status: "PAID",
      amountPaise: { gt: 0 },
      appointment: { status: "COMPLETED" },
    },
    orderBy: { paidAt: "asc" },
    select: { id: true },
  });
  if (!payment) return false;

  const [invitee, inviter] = await Promise.all([
    db.user.findUnique({ where: { id: inviteeUserId }, select: { phone: true } }),
    db.user.findUnique({ where: { id: referral.inviterUserId }, select: { phone: true } }),
  ]);
  const phone = phoneKey(invitee?.phone);
  // One reward per mobile number, and never for the inviter's own number.
  const reused = phone ? await db.referral.count({ where: { inviteePhone: phone, status: { in: ["REWARDED", "REVERSED"] } } }) : 0;
  if (phone && (phone === phoneKey(inviter?.phone) || reused > 0)) {
    await db.referral.updateMany({
      where: { id: referral.id, status: "PENDING" },
      data: { status: "BLOCKED", blockedReason: "same_phone" },
    });
    return false;
  }

  const claimed = await db.referral.updateMany({
    where: { id: referral.id, status: "PENDING" },
    data: { status: "REWARDED", rewardedAt: now, qualifyingPaymentId: payment.id, inviteePhone: phone },
  });
  if (claimed.count !== 1) return false;
  const expiresAt = addDays(now, config.referralExpiryDays);
  for (const userId of [referral.inviterUserId, inviteeUserId]) {
    await withLock(db, [creditLockKey(userId)], (tx) =>
      earnCredit(tx, {
        userId,
        amountPaise: config.referralCreditPaise,
        expiresAt,
        referralId: referral.id,
        note: userId === inviteeUserId ? "Welcome credit for joining with an invite." : "Thanks for inviting a friend.",
      }),
    );
  }
  await db.auditLog.create({
    data: {
      actorId: null,
      action: "referral.rewarded",
      entityType: "referral",
      entityId: referral.id,
      metadata: { paymentId: payment.id, creditPaise: config.referralCreditPaise },
    },
  });
  const amount = `₹${Math.round(config.referralCreditPaise / 100)}`;
  await Promise.all([
    notifyUser(db, { userId: referral.inviterUserId, kind: "system", title: `You earned ${amount} credit`, body: "Your friend finished their first visit. Use the credit on your next booking or consult.", href: "/patient/refer" }, { now }).catch(() => undefined),
    notifyUser(db, { userId: inviteeUserId, kind: "system", title: `You earned ${amount} credit`, body: "Thanks for joining with an invite. Use it on your next booking or consult.", href: "/patient/refer" }, { now }).catch(() => undefined),
  ]);
  return true;
}

/** The qualifying visit was refunded in full: take back what is left of both credits. */
export async function reverseReferralForPayment(db: PrismaClient, paymentId: string, now = new Date()) {
  const r = await db.referral.findFirst({ where: { qualifyingPaymentId: paymentId, status: "REWARDED" }, select: { id: true } });
  if (!r) return 0;
  const claimed = await db.referral.updateMany({ where: { id: r.id, status: "REWARDED" }, data: { status: "REVERSED" } });
  if (claimed.count !== 1) return 0;
  const taken = await clawbackReferralCredit(db, r.id, "The invited visit was refunded.");
  await db.auditLog.create({
    data: { actorId: null, action: "referral.reversed", entityType: "referral", entityId: r.id, metadata: { paymentId, takenPaise: taken, at: now.toISOString() } },
  });
  return taken;
}

function maskName(name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? "";
  return first ? `${first.slice(0, 1).toUpperCase()}${first.slice(1, 12)}` : "Friend";
}

/** Refer-and-earn page: the patient's code, terms, wallet and invites. */
export async function getReferralSummary(db: PrismaClient, userId: string, now = new Date()) {
  const config = await getOffersConfig(db);
  const [code, wallet, invites, referredBy] = await Promise.all([
    config.referralEnabled ? getOrCreateReferralCode(db, userId) : Promise.resolve(null),
    getCreditWallet(db, userId, now),
    db.referral.findMany({
      where: { inviterUserId: userId },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { invitee: { select: { name: true } } },
    }),
    db.referral.findUnique({ where: { inviteeUserId: userId }, select: { status: true } }),
  ]);
  const user = await db.user.findUnique({ where: { id: userId }, select: { createdAt: true } });
  const canClaim =
    config.referralEnabled &&
    !referredBy &&
    Boolean(user && user.createdAt.getTime() >= now.getTime() - REFERRAL_CLAIM_WINDOW_DAYS * 86_400_000);
  return {
    enabled: config.referralEnabled,
    code,
    invitePath: code ? `/register?ref=${code}` : null,
    creditPaise: config.referralCreditPaise,
    expiryDays: config.referralExpiryDays,
    combineWithCoupon: config.combineCouponAndCredit,
    wallet,
    referredBy: referredBy?.status ?? null,
    canClaim: canClaim && !(await hasPaidVisit(db, userId)),
    invites: invites.map((r) => ({
      id: r.id,
      name: maskName(r.invitee.name),
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      rewardedAt: r.rewardedAt?.toISOString() ?? null,
    })),
    counts: {
      invited: invites.length,
      rewarded: invites.filter((r) => r.status === "REWARDED").length,
    },
  };
}

export type ReferralSummary = Awaited<ReturnType<typeof getReferralSummary>>;

/** Sweep: pending invites whose friend has since completed a paid visit (any path). */
export async function sweepReferralRewards(db: PrismaClient, now = new Date()): Promise<number> {
  const due = await db.referral.findMany({
    where: {
      status: "PENDING",
      invitee: {
        payments: {
          some: {
            purpose: { in: ["APPOINTMENT", "INSTANT_CONSULT"] },
            status: "PAID",
            amountPaise: { gt: 0 },
            appointment: { status: "COMPLETED" },
          },
        },
      },
    },
    select: { inviteeUserId: true },
    take: 50,
  });
  let n = 0;
  for (const r of due) if (await maybeRewardReferral(db, r.inviteeUserId, now)) n += 1;
  return n;
}
