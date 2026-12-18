import { createHash, randomInt } from "node:crypto";
import type { PrismaClient } from "@docbook/database";
import { toE164IndianMobile } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { getSmsProvider } from "../notifications/sms-provider";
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
  input: { phone: string; purpose?: "login" | "register" },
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
  const channel =
    process.env.SMS_CHANNEL?.trim().toLowerCase() === "whatsapp"
      ? "whatsapp"
      : "sms";
  await provider.send({
    to: phone,
    channel,
    body: `Docbook OTP: ${code}. Valid for 10 minutes.`,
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
  input: { phone: string; code: string; purpose?: "login" | "register" },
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
  if (challenge.attempts >= 5) {
    throw new AuthorizationError("OTP_LOCKED", "Too many invalid attempts.", 429);
  }

  const ok = challenge.codeHash === hashCode(input.code.trim());
  if (!ok) {
    await db.phoneOtpChallenge.update({
      where: { id: challenge.id },
      data: { attempts: { increment: 1 } },
    });
    throw new AuthorizationError("OTP_INVALID", "Incorrect OTP.", 400);
  }

  await db.phoneOtpChallenge.update({
    where: { id: challenge.id },
    data: { consumedAt: new Date() },
  });

  return { phone, purpose, verified: true as const };
}

/** Find or create a patient user for verified phone (OTP login). */
export async function upsertUserForVerifiedPhone(
  db: PrismaClient,
  phone: string,
  name?: string,
) {
  const existing = await db.user.findFirst({ where: { phone } });
  if (existing) return existing;

  const email = `phone_${phone.replace(/\D/g, "")}@otp.docbook.local`;
  const id = `otp_${createHash("sha256").update(phone).digest("hex").slice(0, 24)}`;

  return db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        id,
        name: name?.trim() || `Patient ${phone.slice(-4)}`,
        email,
        emailVerified: true,
        phone,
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
