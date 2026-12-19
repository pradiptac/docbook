import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  assertNoClientRoleEscalation,
  claimReferral,
  takeRateLimitAsync,
} from "@docbook/business-logic";
import { registerBodySchema } from "@docbook/validation";
import { APIError } from "better-auth/api";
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

  try {
    const result = await auth.api.signUpEmail({
      body: {
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
        phone: parsed.data.phone,
      },
      headers: request.headers,
    });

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
