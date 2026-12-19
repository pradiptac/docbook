import { createHmac } from "node:crypto";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  upsertUserForVerifiedPhone,
  verifyPhoneOtp,
} from "@docbook/business-logic";
import { verifyOtpSchema } from "@docbook/validation";
import { jsonError } from "@/lib/api-auth";
import { auth } from "@/lib/auth";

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

    // A real Better Auth session: same store, cookie name (with the
    // __Secure- prefix over HTTPS) and signature as a password sign-in.
    const ctx = await auth.$context;
    const session = await ctx.internalAdapter.createSession(user.id);
    if (!session) throw new Error("Could not create session");
    const token = session.token;
    const cookieName = ctx.authCookies.sessionToken.name;
    const opts = ctx.authCookies.sessionToken.attributes;
    const signature = createHmac("sha256", ctx.secret).update(token).digest("base64");
    const maxAge = ctx.sessionConfig.expiresIn;
    const sameSite = String(opts.sameSite ?? "lax").toLowerCase();
    const cookieValue = encodeURIComponent(`${token}.${signature}`);
    const cookie = [
      `${cookieName}=${cookieValue}`,
      `Path=${opts.path ?? "/"}`,
      "HttpOnly",
      `SameSite=${sameSite === "none" ? "None" : sameSite === "strict" ? "Strict" : "Lax"}`,
      `Max-Age=${maxAge}`,
      opts.secure ? "Secure" : "",
    ]
      .filter(Boolean)
      .join("; ");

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
        /** Cookie name to send it under (differs between http and https). */
        sessionCookieName: cookieName,
        /** Signed cookie value, exactly as the browser would store it. */
        sessionCookieValue: cookieValue,
        sessionMaxAge: maxAge,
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
