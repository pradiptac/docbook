import { connection } from "next/server";
import { takeRateLimitAsync } from "@docbook/business-logic";
import { loginBodySchema } from "@docbook/validation";
import { APIError } from "better-auth/api";
import { prisma } from "@docbook/database";
import { auth } from "@/lib/auth";
import { clientIpFromHeaders } from "@/lib/client-ip";

/** Same client IP rule as the proxy: a spoofed left-hand X-Forwarded-For is ignored. */
function clientKey(request: Request): string {
  return clientIpFromHeaders((name) => request.headers.get(name));
}

export async function POST(request: Request) {
  await connection();

  const limit = await takeRateLimitAsync(
    `login:${clientKey(request)}`,
    20,
    60_000,
  );
  if (!limit.allowed) {
    return Response.json(
      { code: "RATE_LIMITED", message: "Too many login attempts." },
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

  const parsed = loginBodySchema.safeParse(json);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid login payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const result = await auth.api.signInEmail({
      body: {
        email: parsed.data.email,
        password: parsed.data.password,
      },
      headers: request.headers,
    });

    return Response.json(
      {
        user: {
          id: result.user.id,
          name: result.user.name,
          email: result.user.email,
        },
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof APIError) {
      // No account with this email at all: say so, so the sign-in page can
      // move the person straight to "create account" (keeping their booking).
      // The 20-a-minute limit above keeps this from being used to scan emails.
      const known = await prisma.user
        .findFirst({ where: { email: { equals: parsed.data.email.trim(), mode: "insensitive" } }, select: { id: true } })
        .catch(() => ({ id: "unknown" }));
      if (!known) {
        return Response.json(
          {
            code: "ACCOUNT_NOT_FOUND",
            message: "There is no account with this email yet.",
          },
          { status: 404, headers: { "cache-control": "no-store" } },
        );
      }
      return Response.json(
        {
          code: "INVALID_CREDENTIALS",
          message: "Invalid email or password.",
        },
        { status: 401 },
      );
    }
    throw error;
  }
}
