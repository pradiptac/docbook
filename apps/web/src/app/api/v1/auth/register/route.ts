import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  reportError,
  checkSignUpCodes,
  finishSignUp,
  assertNoClientRoleEscalation,
  claimReferral,
  takeRateLimitAsync,
} from "@docbook/business-logic";
import { registerBodySchema, toE164IndianMobile } from "@docbook/validation";
import { APIError } from "better-auth/api";
import { jsonError } from "@/lib/api-auth";
import { auth } from "@/lib/auth";
import { clientIpFromHeaders } from "@/lib/client-ip";

/** Same client IP rule as the proxy: a spoofed left-hand X-Forwarded-For is ignored. */
function clientKey(request: Request): string {
  return clientIpFromHeaders((name) => request.headers.get(name));
}

export async function POST(request: Request) {
  await connection();

  const limit = await takeRateLimitAsync(
    `register:${clientKey(request)}`,
    10,
    60_000,
  );
  if (!limit.allowed) {
    return Response.json(
      { code: "RATE_LIMITED", message: "Too many registration attempts." },
      {
        status: 429,
        headers: {
          "retry-after": String(Math.ceil(limit.retryAfterMs / 1000)),
          "cache-control": "no-store",
        },
      },
    );
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json(
      { code: "INVALID_JSON", message: "Request body must be JSON." },
      { status: 400 },
    );
  }

  if (
    typeof json === "object" &&
    json !== null &&
    "roles" in json
  ) {
    try {
      assertNoClientRoleEscalation((json as { roles?: unknown }).roles);
    } catch (error) {
      return Response.json(
        {
          code: "ROLE_ESCALATION_REJECTED",
          message:
            error instanceof Error
              ? error.message
              : "Client-supplied roles are not accepted.",
        },
        { status: 400 },
      );
    }
  }

  const parsed = registerBodySchema.safeParse(json);
  if (!parsed.success) {
    const flat = parsed.error.flatten();
    const firstFieldError = Object.values(flat.fieldErrors).flat()[0];
    const message =
      (typeof firstFieldError === "string" && firstFieldError) ||
      flat.formErrors[0] ||
      "Invalid registration payload.";
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message,
        details: flat,
      },
      { status: 400 },
    );
  }

  // Kept as +91XXXXXXXXXX like everywhere else, so one number is one account
  // however it was typed.
  const phone = parsed.data.phone ? toE164IndianMobile(parsed.data.phone) : null;
  let proven: { email: boolean; phone: boolean };
  try {
    proven = await checkSignUpCodes(prisma, { ...parsed.data, phone });
  } catch (error) {
    return jsonError(error);
  }

  try {
    const result = await auth.api.signUpEmail({
      body: {
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
        ...(phone ? { phone } : {}),
      },
      headers: request.headers,
    });

    await finishSignUp(prisma, result.user.id, parsed.data.email, proven);

    // Friend's invite code: a bad or blocked code never stops the sign-up.
    let referral: string | null = null;
    if (parsed.data.referralCode) {
      referral = await claimReferral(prisma, result.user.id, parsed.data.referralCode)
        .then((r) => r.status as string)
        .catch((err: { code?: string }) => err?.code ?? "REFERRAL_FAILED");
    }

    return Response.json(
      {
        user: {
          id: result.user.id,
          name: result.user.name,
          email: result.user.email,
        },
        referral,
      },
      { status: 201, headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof APIError) {
      const status = error.statusCode ?? 400;
      // Our own database refused the row, which the library words as
      // "Failed to create user": say that it was not them.
      if (error.body?.code === "FAILED_TO_CREATE_USER") {
        console.error("Sign-up could not save the account", error);
        reportError(prisma, { source: "web", place: "POST /api/v1/auth/register", error });
        return Response.json(
          {
            code: "REGISTER_FAILED",
            message: "We couldn't create your account just now. Please try again in a minute.",
          },
          { status: 500 },
        );
      }
      const message = error.message || "Registration failed.";
      const code =
        status === 422 || /exist|already/i.test(message)
          ? "EMAIL_OR_PHONE_TAKEN"
          : "REGISTER_FAILED";
      return Response.json({ code, message }, { status });
    }
    throw error;
  }
}
