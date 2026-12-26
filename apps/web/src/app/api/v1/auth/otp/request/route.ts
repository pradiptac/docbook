import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { requestPhoneOtp, takeRateLimitAsync } from "@docbook/business-logic";
import { requestOtpSchema } from "@docbook/validation";
import { jsonError } from "@/lib/api-auth";
import { clientIpFromHeaders } from "@/lib/client-ip";

export async function POST(request: Request) {
  await connection();
  // Per phone limits live in requestPhoneOtp; this stops one IP texting many numbers.
  const ip = clientIpFromHeaders((name) => request.headers.get(name));
  const limit = await takeRateLimitAsync(`otp-ip:${ip}`, 10, 15 * 60_000);
  if (!limit.allowed) {
    return Response.json(
      { code: "RATE_LIMITED", message: "Too many code requests. Try again later." },
      {
        status: 429,
        headers: {
          "retry-after": String(Math.ceil(limit.retryAfterMs / 1000)),
          "cache-control": "no-store",
        },
      },
    );
  }
  const body = await request.json().catch(() => null);
  const parsed = requestOtpSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid OTP request.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const result = await requestPhoneOtp(prisma, parsed.data);
    return Response.json(result, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
