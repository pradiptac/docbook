import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { requestPhoneOtp } from "@docbook/business-logic";
import { requestOtpSchema } from "@docbook/validation";
import { jsonError } from "@/lib/api-auth";

export async function POST(request: Request) {
  await connection();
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
