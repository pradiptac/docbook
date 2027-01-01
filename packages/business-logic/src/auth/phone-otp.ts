import { getSmsBrand } from "../notifications/sms-brand";
import { createHash, randomBytes, randomInt } from "node:crypto";
import type { PrismaClient } from "@docbook/database";
import { toE164IndianMobile } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { getSmsProvider } from "../notifications/sms-provider";
import { getMessageChannel } from "../settings/integration-keys";
import { takeRateLimitAsync } from "../security/rate-limit";

function hashCode(code: string) {
  return createHash("sha256").update(code).digest("hex");
}

function normalizePhone(phone: string) {
  const e164 = toE164IndianMobile(phone);
  if (!e164) {
    throw new AuthorizationError(
      "INVALID_PHONE",
      "Enter a valid 10-digit Indian mobile number (starts with 6–9).",
      400,
    );
  }
  return e164;
}

export async function requestPhoneOtp(
  db: PrismaClient,
  input: { phone: string; purpose?: "login" | "register" | "caregiver" | "account" | "reset"; body?: (code: string, smsBrand: string) => string },
) {
  const phone = normalizePhone(input.phone);
  const purpose = input.purpose ?? "login";

  const limit = await takeRateLimitAsync(`otp:${phone}`, 5, 15 * 60_000);
  if (!limit.allowed) {
    throw new AuthorizationError(
      "RATE_LIMITED",
      "Too many OTP requests. Try again later.",
      429,
    );
  }

  const code = String(randomInt(100000, 999999));
  const expiresAt = new Date(Date.now() + 10 * 60_000);

  await db.phoneOtpChallenge.create({
    data: {
      phone,
      codeHash: hashCode(code),
      purpose,
      expiresAt,
    },
  });

  const provider = getSmsProvider();
  const channel = getMessageChannel();
  const brand = await getSmsBrand(db);
  await provider.send({
    to: phone,
    channel,
    body: input.body ? input.body(code, brand) : `${brand} OTP: ${code}. Valid for 10 minutes.`,
  });

  return {
    phone,
    purpose,
    expiresAt: expiresAt.toISOString(),
    /** Dev/console only — never returned when Twilio is live. */
    debugCode:
      provider.name === "console" && process.env.NODE_ENV !== "production"
        ? code
        : undefined,
  };
}

export async function verifyPhoneOtp(
  db: PrismaClient,
  input: { phone: string; code: string; purpose?: "login" | "register" | "caregiver" | "account" | "reset" },
) {
  const phone = normalizePhone(input.phone);
  const purpose = input.purpose ?? "login";
  const challenge = await db.phoneOtpChallenge.findFirst({
    where: {
      phone,
      purpose,
      consumedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });
  if (!challenge) {
    throw new AuthorizationError("OTP_EXPIRED", "OTP expired or not found.", 400);
  }
  // Count the attempt before comparing, atomically, so parallel guesses
  // cannot all slip under the limit.
  const counted = await db.phoneOtpChallenge.updateMany({
    where: { id: challenge.id, consumedAt: null, attempts: { lt: 5 } },
    data: { attempts: { increment: 1 } },
  });
  if (counted.count !== 1) {
    throw new AuthorizationError("OTP_LOCKED", "Too many invalid attempts.", 429);
  }

  const ok = challenge.codeHash === hashCode(input.code.trim());
  if (!ok) {
    throw new AuthorizationError("OTP_INVALID", "Incorrect OTP.", 400);
  }

  const consumed = await db.phoneOtpChallenge.updateMany({
    where: { id: challenge.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  if (consumed.count !== 1) {
    throw new AuthorizationError("OTP_EXPIRED", "OTP expired or not found.", 400);
  }

  return { phone, purpose, verified: true as const };
}

/** Find or create a patient user for verified phone (OTP login). */
export async function upsertUserForVerifiedPhone(
  db: PrismaClient,
  phone: string,
  name?: string,
) {
  const existing = await db.user.findFirst({ where: { phone } });
  if (existing?.phoneVerifiedAt) return existing;
  if (existing) {
    // The number was typed into this account but never proven: proving it
    // now must not open someone else's account. Release the claim instead.
    await db.user.update({ where: { id: existing.id }, data: { phone: null } });
    await db.auditLog.create({
      data: {
        actorId: null,
        action: "user.unverified_phone_released",
        entityType: "user",
        entityId: existing.id,
      },
    });
  }

  const email = `phone_${phone.replace(/\D/g, "")}@otp.docbook.local`;
  const taken = await db.user.findFirst({ where: { email }, select: { id: true, phone: true } });
  if (taken) {
    // An earlier OTP account for this number whose phone was released or changed.
    return db.user.update({
      where: { id: taken.id },
      data: { phone, phoneVerifiedAt: new Date() },
    });
  }
  // Random, so nobody can work out a patient's user id from their number.
  const id = `otp_${randomBytes(12).toString("hex")}`;

  return db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        id,
        name: name?.trim() || `Patient ${phone.slice(-4)}`,
        email,
        emailVerified: true,
        phone,
        phoneVerifiedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
    await tx.userRole.create({
      data: { userId: user.id, role: "PATIENT" },
    });
    await tx.patientProfile.create({
      data: { userId: user.id },
    });
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "user.provisioned_otp",
        entityType: "user",
        entityId: user.id,
        metadata: { phone },
      },
    });
    return user;
  });
}
