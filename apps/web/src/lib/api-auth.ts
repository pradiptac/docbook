import { headers } from "next/headers";
import { prisma } from "@docbook/database";
import {
  AuthorizationError,
  EntitlementError,
  authenticateApiKey,
  getMePayload,
  parseBearerApiKey,
  requireRoles,
} from "@docbook/business-logic";
import type { MeResponse, UserRole } from "@docbook/shared-types";
import { auth } from "@/lib/auth";
import {
  apiKeyRateLimitConfig,
  rateLimitedResponse,
  takeApiRateLimit,
} from "@/lib/api-rate-limit";

export type AuthedPrincipal = {
  userId: string;
  me: MeResponse;
  roles: UserRole[];
  authMethod: "session" | "api_key";
  apiKey?: {
    id: string;
    scopes: string[];
    clinicId: string | null;
    doctorProfileId: string | null;
  };
};

export function jsonError(error: unknown) {
  if (error instanceof EntitlementError) {
    return Response.json(error.toJSON(), {
      status: error.status,
      headers: { "cache-control": "private, no-store" },
    });
  }
  if (error instanceof AuthorizationError) {
    return Response.json(
      { code: error.code, message: error.message },
      { status: error.status, headers: { "cache-control": "private, no-store" } },
    );
  }
  throw error;
}

async function fromSession(
  requiredRoles?: UserRole[],
): Promise<AuthedPrincipal | Response> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return Response.json(
      { code: "UNAUTHORIZED", message: "Authentication required." },
      { status: 401, headers: { "cache-control": "private, no-store" } },
    );
  }

  const me = await getMePayload(prisma, session.user.id);
  if (!me) {
    return Response.json(
      { code: "UNAUTHORIZED", message: "Authentication required." },
      { status: 401, headers: { "cache-control": "private, no-store" } },
    );
  }

  if (requiredRoles?.length) {
    try {
      requireRoles(me.roles, requiredRoles);
    } catch (error) {
      return jsonError(error);
    }
  }

  return {
    userId: session.user.id,
    me,
    roles: me.roles,
    authMethod: "session",
  };
}

async function fromApiKey(
  secret: string,
  requiredRoles?: UserRole[],
): Promise<AuthedPrincipal | Response> {
  const key = await authenticateApiKey(prisma, secret);
  if (!key) {
    return Response.json(
      { code: "UNAUTHORIZED", message: "Invalid or revoked API key." },
      { status: 401, headers: { "cache-control": "private, no-store" } },
    );
  }

  const { limit, windowMs } = apiKeyRateLimitConfig();
  const quota = await takeApiRateLimit(`apikey:${key.apiKeyId}`, limit, windowMs);
  if (!quota.allowed) {
    return rateLimitedResponse(quota);
  }

  const me = await getMePayload(prisma, key.createdByUserId);
  if (!me) {
    return Response.json(
      { code: "UNAUTHORIZED", message: "API key owner no longer exists." },
      { status: 401, headers: { "cache-control": "private, no-store" } },
    );
  }

  if (requiredRoles?.length) {
    try {
      requireRoles(me.roles, requiredRoles);
    } catch (error) {
      return jsonError(error);
    }
  }

  return {
    userId: key.createdByUserId,
    me,
    roles: me.roles,
    authMethod: "api_key",
    apiKey: {
      id: key.apiKeyId,
      scopes: key.scopes,
      clinicId: key.clinicId,
      doctorProfileId: key.doctorProfileId,
    },
  };
}

/**
 * Accept Better Auth session cookie **or** `Authorization: Bearer dbk_live_…`.
 * Prefer Bearer when both are present. Key management routes should require session.
 */
export async function requireAuthedUser(
  requiredRoles?: UserRole[],
): Promise<AuthedPrincipal | Response> {
  const headerStore = await headers();
  const bearer = parseBearerApiKey(headerStore.get("authorization"));
  if (bearer) {
    return fromApiKey(bearer, requiredRoles);
  }
  return fromSession(requiredRoles);
}

/** Session-only gate — partner API keys cannot manage keys. */
export async function requireSessionUser(
  requiredRoles?: UserRole[],
): Promise<AuthedPrincipal | Response> {
  const headerStore = await headers();
  if (parseBearerApiKey(headerStore.get("authorization"))) {
    return Response.json(
      {
        code: "SESSION_REQUIRED",
        message: "API key management requires a user session, not a Bearer key.",
      },
      { status: 403, headers: { "cache-control": "private, no-store" } },
    );
  }
  return fromSession(requiredRoles);
}
