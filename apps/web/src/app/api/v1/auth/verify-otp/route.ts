import { randomBytes } from "node:crypto";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  upsertUserForVerifiedPhone,
  verifyPhoneOtp,
} from "@docbook/business-logic";
import { verifyOtpSchema } from "@docbook/validation";
import { jsonError } from "@/lib/api-auth";

/**
 * Phone OTP verify → Better Auth-compatible session cookie (D-052).
 */
export async function POST(request: Request) {
  await connection();
  const body = await request.json().catch(() => null);
  const parsed = verifyOtpSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid OTP verification.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const verified = await verifyPhoneOtp(prisma, parsed.data);
    const user = await upsertUserForVerifiedPhone(
      prisma,
      verified.phone,
      parsed.data.name,
    );

    const token = randomBytes(32).toString("hex");
    const sessionId = randomBytes(16).toString("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await prisma.session.create({
      data: {
        id: sessionId,
        token,
        userId: user.id,
        expiresAt,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    const cookie = `better-auth.session_token=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 60 * 60}${secure}`;

    return Response.json(
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          phone: user.phone,
        },
        verified: true,
        /** Returned for Expo clients that cannot read Set-Cookie. */
        sessionToken: token,
      },
      {
        headers: {
          "cache-control": "no-store",
          "set-cookie": cookie,
        },
      },
    );
  } catch (error) {
    return jsonError(error);
  }
}
