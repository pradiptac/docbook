import { reportError } from "../administration/errors";
import { createHash, randomInt, randomUUID } from "node:crypto";
import type { Prisma, PrismaClient } from "@docbook/database";
import { toE164IndianMobile } from "@docbook/validation";
import { requestPhoneOtp, verifyPhoneOtp } from "../auth/phone-otp";
import { AuthorizationError } from "../authz/permissions";
import { phoneLookupVariants } from "../notifications/whatsapp-assistant";
import { getEmailProvider, type EmailProvider } from "../notifications/provider";
import { getSmsProvider } from "../notifications/sms-provider";
import { takeRateLimitAsync } from "../security/rate-limit";
import { DEFAULT_PLATFORM_NAME, getPlatformBranding } from "../settings/branding";
import { ensureIntegrationKeys } from "../settings/integration-keys";
import { processImageUpload } from "../storage/images";
import { getObjectStore } from "../storage/object-store";

/**
 * What a person keeps on their own account: a photo, and an email and mobile
 * number they have proven with a code. A number or address is only ever saved
 * here once its code is right, so nobody can claim somebody else's.
 */

const CODE_MS = 10 * 60_000;
const TRY_LIMIT = 5;
type EmailOptions = { email?: EmailProvider; now?: Date };

const fail = (code: string, message: string, status = 400): never => {
  throw new AuthorizationError(code, message, status);
};
const hash = (code: string) => createHash("sha256").update(code).digest("hex");

/** Addresses we make up for people who signed in by mobile or were added at a desk. */
export function isPlaceholderEmail(email: string): boolean {
  return /@[^@]+\.local$/i.test(email);
}

/* ---------------- Photo ---------------- */

export async function setAccountPhoto(db: PrismaClient, userId: string, body: Buffer) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { imageObjectKey: true } });
  const img = await processImageUpload(body, { maxEdge: 640 });
  const store = getObjectStore();
  const ext = img.contentType === "image/png" ? "png" : img.contentType === "image/webp" ? "webp" : "jpg";
  const stored = await store.put({ folder: `users/${userId}`, fileName: `photo.${ext}`, contentType: img.contentType, body: img.body });
  const image = `/api/v1/me/photo?v=${randomUUID().slice(0, 8)}`;
  try {
    await db.user.update({ where: { id: userId }, data: { image, imageObjectKey: stored.objectKey } });
  } catch (error) {
    await store.delete(stored.objectKey).catch(() => undefined);
    throw error;
  }
  if (user.imageObjectKey && user.imageObjectKey !== stored.objectKey) {
    await store.delete(user.imageObjectKey).catch(() => undefined);
  }
  return { image };
}

export async function removeAccountPhoto(db: PrismaClient, userId: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { imageObjectKey: true } });
  await db.user.update({ where: { id: userId }, data: { image: null, imageObjectKey: null } });
  if (user.imageObjectKey) await getObjectStore().delete(user.imageObjectKey).catch(() => undefined);
  return { image: null };
}

/** The person's own photo. `redirect` is a picture that came with their Google sign-in. */
export async function readAccountPhoto(
  db: PrismaClient,
  userId: string,
): Promise<{ body: Buffer; contentType: string } | { redirect: string } | null> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { image: true, imageObjectKey: true } });
  if (!user?.imageObjectKey) return user?.image?.startsWith("https://") ? { redirect: user.image } : null;
  const body = await getObjectStore().get(user.imageObjectKey).catch(() => null);
  if (!body) return null;
  const ext = user.imageObjectKey.split(".").pop();
  return { body: Buffer.from(body), contentType: ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg" };
}

/* ---------------- Mobile number ---------------- */

const cleanPhone = (raw: unknown): string =>
  (typeof raw === "string" ? toE164IndianMobile(raw) : null) ??
  fail("INVALID_PHONE", "Enter a valid 10-digit Indian mobile number (starts with 6–9).");

/** Sends a code to a number the person wants on their account. */
export async function requestAccountPhoneCode(db: PrismaClient, userId: string, rawPhone: unknown) {
  const phone = cleanPhone(rawPhone);
  const limit = await takeRateLimitAsync(`account-phone:${userId}`, 5, 15 * 60_000);
  if (!limit.allowed) fail("RATE_LIMITED", "Too many codes asked for. Try again in 15 minutes.", 429);
  const sent = await requestPhoneOtp(db, { phone, purpose: "account" });
  return { phone, expiresAt: sent.expiresAt, debugCode: sent.debugCode };
}

/** Saves the number as proven. Another account that only typed it lets it go; one that proved it keeps it. */
export async function confirmAccountPhone(db: PrismaClient, userId: string, input: { phone?: unknown; code?: unknown }) {
  const phone = cleanPhone(input.phone);
  await verifyPhoneOtp(db, { phone, code: String(input.code ?? ""), purpose: "account" });
  await db.$transaction(async (tx) => {
    const others = await tx.user.findMany({
      where: { id: { not: userId }, phone: { in: phoneLookupVariants(phone) } },
      select: { id: true, phoneVerifiedAt: true },
    });
    if (others.some((o) => o.phoneVerifiedAt)) {
      fail("PHONE_TAKEN", "This mobile number belongs to another account. Sign in with that number instead, or use a different one.", 409);
    }
    for (const o of others) {
      await tx.user.update({ where: { id: o.id }, data: { phone: null } });
      await audit(tx, userId, "user.unverified_phone_released", o.id);
    }
    await tx.user.update({ where: { id: userId }, data: { phone, phoneVerifiedAt: new Date() } });
    await audit(tx, userId, "user.phone_verified", userId);
  });
  return { phone, phoneVerified: true as const };
}

const audit = (tx: Prisma.TransactionClient, actorId: string, action: string, entityId: string) =>
  tx.auditLog.create({ data: { actorId, action, entityType: "user", entityId } });

/* ---------------- Email ---------------- */

/** Can this server really send one? Without a mail or SMS account nobody would get the code. */
const live = (name: string) => name !== "console" || process.env.NODE_ENV !== "production";

/** Emails a code and keeps its hash under `key`. A new code replaces the last one. */
async function sendEmailCode(db: PrismaClient, key: string, email: string, options: EmailOptions = {}) {
  const limit = await takeRateLimitAsync(`email-code:${key}`, 5, 15 * 60_000);
  if (!limit.allowed) fail("RATE_LIMITED", "Too many codes asked for. Try again in 15 minutes.", 429);
  const now = options.now ?? new Date();
  const code = String(randomInt(100000, 1000000));
  await db.$transaction([
    db.verification.deleteMany({ where: { identifier: key } }),
    db.verification.create({
      data: { id: randomUUID(), identifier: key, value: JSON.stringify({ email, hash: hash(code) }), expiresAt: new Date(now.getTime() + CODE_MS) },
    }),
  ]);
  const { platformName } = await getPlatformBranding(db).catch(() => ({ platformName: DEFAULT_PLATFORM_NAME }));
  const provider = options.email ?? getEmailProvider();
  const ignore = "If you did not ask for this, ignore this email. Your account has not changed.";
  try {
    await provider.send({
      to: email,
      subject: `${code} is your ${platformName} code`,
      text: `Your ${platformName} code is ${code}. It works for 10 minutes.\n\n${ignore}`,
      html: `<p>Your ${platformName} code is</p><p style="font-size:28px;font-weight:600;letter-spacing:4px">${code}</p><p>It works for 10 minutes. ${ignore}</p>`,
    });
  } catch (error) {
    console.error("A code could not be emailed", error);
    reportError(db, { source: "web", place: "sign-up code by email", error });
    fail("EMAIL_NOT_SENT", "We couldn't send a code to this email. Check the address and try again.", 502);
  }
  return provider.name === "console" && process.env.NODE_ENV !== "production" ? code : undefined;
}

/** Checks a code without using it up; `dropEmailCode` does that once the work is done. */
async function checkEmailCode(db: PrismaClient, key: string, rawCode: unknown, now = new Date()): Promise<string> {
  const tries = await takeRateLimitAsync(`email-code-try:${key}`, TRY_LIMIT, CODE_MS);
  if (!tries.allowed) fail("RATE_LIMITED", "Too many wrong codes. Try again in 10 minutes.", 429);
  const row = await db.verification.findFirst({ where: { identifier: key, expiresAt: { gt: now } } });
  if (!row) return fail("CODE_EXPIRED", "This email code has expired. Ask for a new one.");
  const saved = JSON.parse(row.value) as { email: string; hash: string };
  if (saved.hash !== hash(String(rawCode ?? "").trim())) fail("CODE_INVALID", "The email code is not right. Check it and try again.");
  return saved.email;
}

const dropEmailCode = (db: Prisma.TransactionClient, key: string) => db.verification.deleteMany({ where: { identifier: key } });

const emailKey = (userId: string) => `email-code:${userId}`;
const resetKey = (userId: string) => `reset-code:${userId}`;
const signUpKey = (email: string) => `signup-code:${email.trim().toLowerCase()}`;

/** Every code row that can stand under a person's name, for erasing them. */
export const codeKeysOf = (userId: string, email: string) => [emailKey(userId), resetKey(userId), signUpKey(email)];

/**
 * Emails a code. An account with its own address proves that one; an account
 * that has none yet (mobile sign-in) may name one.
 */
export async function requestAccountEmailCode(db: PrismaClient, userId: string, rawEmail: unknown, options: EmailOptions = {}) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true, emailVerified: true } });
  let email = user.email;
  if (isPlaceholderEmail(email)) {
    email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
    if (email.length > 200 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) || isPlaceholderEmail(email)) {
      fail("INVALID_EMAIL", "Enter a valid email address.");
    }
  } else if (user.emailVerified) {
    fail("ALREADY_VERIFIED", "This email is already verified.", 409);
  }
  return { email, debugCode: await sendEmailCode(db, emailKey(userId), email, options) };
}

export async function confirmAccountEmail(db: PrismaClient, userId: string, rawCode: unknown, now = new Date()) {
  const key = emailKey(userId);
  const email = await checkEmailCode(db, key, rawCode, now);
  await db.$transaction(async (tx) => {
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
    // The address on the account changed since the code went out.
    if (user.email !== email && !isPlaceholderEmail(user.email)) fail("CODE_EXPIRED", "This email code has expired. Ask for a new one.");
    const other = await tx.user.findFirst({
      where: { id: { not: userId }, email: { equals: email, mode: "insensitive" } },
      select: { id: true },
    });
    if (other) fail("EMAIL_TAKEN", "This email belongs to another account. Sign in to that account, or use a different email.", 409);
    await tx.user.update({ where: { id: userId }, data: { email, emailVerified: true } });
    await dropEmailCode(tx, key);
    await audit(tx, userId, "user.email_verified", userId);
  });
  return { email, emailVerified: true as const };
}

/* ---------------- Signing up ---------------- */

/** Accounts that hold a number, proven or only typed, in any form it was saved. */
const phoneHolder = (db: PrismaClient, phone: string) =>
  db.user.findFirst({
    where: { phone: { in: phoneLookupVariants(phone) } },
    orderBy: { phoneVerifiedAt: { sort: "desc", nulls: "last" } },
    select: { id: true, name: true, email: true, phoneVerifiedAt: true },
  });
const emailHolder = (db: PrismaClient, email: string) =>
  db.user.findFirst({ where: { email: { equals: email.trim(), mode: "insensitive" } }, select: { id: true, email: true } });

async function assertFreeToSignUp(db: PrismaClient, email: string, phone: string | null) {
  if (await emailHolder(db, email)) {
    fail("EMAIL_OR_PHONE_TAKEN", "There is already an account with this email. Sign in, or use a different email.", 422);
  }
  if (phone && (await phoneHolder(db, phone))) {
    fail("PHONE_TAKEN", "This mobile number is already used by another account. Sign in to that account, use a different number, or leave it blank.", 422);
  }
}

/** Which codes a new account needs: one for each way of reaching the person that this server can use. */
async function codesNeeded(phone: string | null, options: EmailOptions = {}) {
  await ensureIntegrationKeys().catch(() => undefined);
  return { email: live((options.email ?? getEmailProvider()).name), phone: Boolean(phone) && live(getSmsProvider().name) };
}

/** Sends one code to the email and a different one to the mobile number, so each is proven on its own. */
export async function requestSignUpCodes(db: PrismaClient, input: { email: string; phone?: string | null }, options: EmailOptions = {}) {
  const email = input.email.trim().toLowerCase();
  const phone = input.phone ? cleanPhone(input.phone) : null;
  await assertFreeToSignUp(db, email, phone);
  const needed = await codesNeeded(phone, options);
  let debugPhoneCode: string | undefined;
  if (phone && needed.phone) {
    debugPhoneCode = (
      await requestPhoneOtp(db, { phone, purpose: "register" }).catch((error: unknown) => {
        if (error instanceof AuthorizationError) throw error;
        console.error("A sign-up code could not be sent by SMS", error);
        reportError(db, { source: "web", place: "sign-up code by SMS", error });
        return fail("PHONE_NOT_SENT", "We couldn't send a code to this mobile number. Check it, or leave it blank for now.", 502);
      })
    ).debugCode;
  }
  const debugEmailCode = needed.email ? await sendEmailCode(db, signUpKey(email), email, options) : undefined;
  return { needed, debugEmailCode, debugPhoneCode };
}

/** Checks the codes of a new account before it is made. Returns what to mark as proven afterwards. */
export async function checkSignUpCodes(
  db: PrismaClient,
  input: { email: string; phone?: string | null; emailCode?: string | null; phoneCode?: string | null },
  options: EmailOptions = {},
) {
  const email = input.email.trim().toLowerCase();
  const phone = input.phone ? cleanPhone(input.phone) : null;
  await assertFreeToSignUp(db, email, phone);
  const needed = await codesNeeded(phone, options);
  if ((needed.email && !input.emailCode) || (needed.phone && !input.phoneCode)) {
    fail("CODE_REQUIRED", "Enter the codes we sent to your email and mobile number.");
  }
  if (needed.email) await checkEmailCode(db, signUpKey(email), input.emailCode, options.now);
  if (phone && needed.phone) await verifyPhoneOtp(db, { phone, code: String(input.phoneCode), purpose: "register" });
  return { email: needed.email, phone: needed.phone };
}

/** The account exists: mark what its codes proved. */
export async function finishSignUp(db: PrismaClient, userId: string, email: string, proven: { email: boolean; phone: boolean }) {
  await dropEmailCode(db, signUpKey(email));
  if (!proven.email && !proven.phone) return;
  await db.user.update({
    where: { id: userId },
    data: { ...(proven.email ? { emailVerified: true } : {}), ...(proven.phone ? { phoneVerifiedAt: new Date() } : {}) },
  });
}

/**
 * Before a sign-in code goes to a mobile number: no account, no SMS. A number
 * that was typed into an account but never proven cannot open that account.
 */
export async function assertPhoneCanSignIn(db: PrismaClient, rawPhone: string) {
  const holder = await phoneHolder(db, cleanPhone(rawPhone));
  if (!holder) return fail("ACCOUNT_NOT_FOUND", "There is no account with this mobile number yet. Create one first.", 404);
  // A record a clinic made at its desk has no other way in, so proving the number may start an account.
  if (!holder.phoneVerifiedAt && !isPlaceholderEmail(holder.email)) {
    fail("PHONE_NOT_VERIFIED", "This mobile number is not verified yet. Sign in with your email, then verify it on your Account page.", 409);
  }
}

/* ---------------- A forgotten password ---------------- */

async function findForReset(db: PrismaClient, rawLogin: unknown) {
  const login = typeof rawLogin === "string" ? rawLogin.trim() : "";
  if (login.includes("@")) {
    const user = await emailHolder(db, login);
    if (!user || isPlaceholderEmail(user.email)) return fail("ACCOUNT_NOT_FOUND", "There is no account with this email yet.", 404);
    return { by: "email" as const, user, phone: null };
  }
  const phone = toE164IndianMobile(login);
  if (!phone) return fail("VALIDATION_ERROR", "Enter your email or 10-digit mobile number.");
  const user = await phoneHolder(db, phone);
  if (!user) return fail("ACCOUNT_NOT_FOUND", "There is no account with this mobile number yet.", 404);
  if (!user.phoneVerifiedAt) return fail("PHONE_NOT_VERIFIED", "This mobile number is not verified yet. Use your email instead.", 409);
  if (isPlaceholderEmail(user.email)) {
    return fail("NO_PASSWORD", "This account has no password. Sign in with a code to your mobile number.", 409);
  }
  return { by: "phone" as const, user, phone };
}

/** Sends a code to the email or proven mobile number of an account. */
export async function requestPasswordReset(db: PrismaClient, login: unknown, options: EmailOptions = {}) {
  const found = await findForReset(db, login);
  if (found.by === "email") return { by: found.by, debugCode: await sendEmailCode(db, resetKey(found.user.id), found.user.email, options) };
  const sent = await requestPhoneOtp(db, { phone: found.phone, purpose: "reset" });
  return { by: found.by, debugCode: sent.debugCode };
}

/** Checks the code. `setPassword` saves the new one and signs every device out. */
export async function resetPasswordWithCode(
  db: PrismaClient,
  input: { login?: unknown; code?: unknown },
  setPassword: (userId: string) => Promise<void>,
  options: EmailOptions = {},
) {
  const found = await findForReset(db, input.login);
  const { id, email } = found.user;
  if (found.by === "email") await checkEmailCode(db, resetKey(id), input.code, options.now);
  else await verifyPhoneOtp(db, { phone: found.phone, code: String(input.code ?? ""), purpose: "reset" });
  await setPassword(id);
  await dropEmailCode(db, resetKey(id));
  if (found.by === "email") await db.user.update({ where: { id }, data: { emailVerified: true } });
  await audit(db, id, "user.password_reset", id);
  const { platformName } = await getPlatformBranding(db).catch(() => ({ platformName: DEFAULT_PLATFORM_NAME }));
  await (options.email ?? getEmailProvider())
    .send({
      to: email,
      subject: `Your ${platformName} password was changed`,
      text: `The password of your ${platformName} account was just changed, and every device was signed out.\n\nIf this was not you, use "Forgot password" on the sign-in page now to set a new one.`,
    })
    .catch(() => undefined);
  return { ok: true as const };
}
