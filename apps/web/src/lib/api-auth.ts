import { headers } from "next/headers";
import { prisma } from "@docbook/database";
import {
  AuthorizationError,
  EntitlementError,
  apiKeyHasScope,
  authenticateApiKey,
  authenticateOauthAccessToken,
  getMePayload,
  hasFeature,
  parseBearerApiKey,
  parseBearerOauthAccessToken,
  recordUsage,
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
  authMethod: "session" | "api_key" | "oauth";
  apiKey?: {
    id: string;
    scopes: string[];
    clinicId: string | null;
    doctorProfileId: string | null;
  };
  oauth?: {
    tokenId: string;
    clientRecordId: string;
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

  if (key.clinicId) {
    const allowed = await hasFeature(
      prisma,
      { kind: "clinic", clinicId: key.clinicId },
      "partner_api",
    );
    if (!allowed) {
      return Response.json(
        {
          code: "PLAN_FEATURE_REQUIRED",
          message: "Partner API requires a plan with partner_api enabled.",
        },
        { status: 402, headers: { "cache-control": "private, no-store" } },
      );
    }
    try {
      await recordUsage(
        prisma,
        { kind: "clinic", clinicId: key.clinicId },
        "max_api_requests_monthly",
        1,
        { apiKeyId: key.apiKeyId },
      );
    } catch (error) {
      return jsonError(error);
    }
  } else if (key.doctorProfileId) {
    const allowed = await hasFeature(
      prisma,
      { kind: "doctor", doctorProfileId: key.doctorProfileId },
      "partner_api",
    );
    if (!allowed) {
      return Response.json(
        {
          code: "PLAN_FEATURE_REQUIRED",
          message: "Partner API requires a plan with partner_api enabled.",
        },
        { status: 402, headers: { "cache-control": "private, no-store" } },
      );
    }
    try {
      await recordUsage(
        prisma,
        { kind: "doctor", doctorProfileId: key.doctorProfileId },
        "max_api_requests_monthly",
        1,
        { apiKeyId: key.apiKeyId },
      );
    } catch (error) {
      return jsonError(error);
    }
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

async function fromOauthToken(
  secret: string,
  requiredRoles?: UserRole[],
): Promise<AuthedPrincipal | Response> {
  const token = await authenticateOauthAccessToken(prisma, secret);
  if (!token) {
    return Response.json(
      { code: "UNAUTHORIZED", message: "Invalid or expired OAuth access token." },
      { status: 401, headers: { "cache-control": "private, no-store" } },
    );
  }

  const { limit, windowMs } = apiKeyRateLimitConfig();
  const quota = await takeApiRateLimit(
    `oauth:${token.clientRecordId}`,
    limit,
    windowMs,
  );
  if (!quota.allowed) {
    return rateLimitedResponse(quota);
  }

  if (token.clinicId) {
    const allowed = await hasFeature(
      prisma,
      { kind: "clinic", clinicId: token.clinicId },
      "partner_api",
    );
    if (!allowed) {
      return Response.json(
        {
          code: "PLAN_FEATURE_REQUIRED",
          message: "Partner API requires a plan with partner_api enabled.",
        },
        { status: 402, headers: { "cache-control": "private, no-store" } },
      );
    }
    try {
      await recordUsage(
        prisma,
        { kind: "clinic", clinicId: token.clinicId },
        "max_api_requests_monthly",
        1,
        { oauthClientId: token.clientRecordId },
      );
    } catch (error) {
      return jsonError(error);
    }
  } else if (token.doctorProfileId) {
    const allowed = await hasFeature(
      prisma,
      { kind: "doctor", doctorProfileId: token.doctorProfileId },
      "partner_api",
    );
    if (!allowed) {
      return Response.json(
        {
          code: "PLAN_FEATURE_REQUIRED",
          message: "Partner API requires a plan with partner_api enabled.",
        },
        { status: 402, headers: { "cache-control": "private, no-store" } },
      );
    }
    try {
      await recordUsage(
        prisma,
        { kind: "doctor", doctorProfileId: token.doctorProfileId },
        "max_api_requests_monthly",
        1,
        { oauthClientId: token.clientRecordId },
      );
    } catch (error) {
      return jsonError(error);
    }
  }

  const me = await getMePayload(prisma, token.createdByUserId);
  if (!me) {
    return Response.json(
      {
        code: "UNAUTHORIZED",
        message: "OAuth client owner no longer exists.",
      },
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
    userId: token.createdByUserId,
    me,
    roles: me.roles,
    authMethod: "oauth",
    oauth: {
      tokenId: token.tokenId,
      clientRecordId: token.clientRecordId,
      scopes: token.scopes,
      clinicId: token.clinicId,
      doctorProfileId: token.doctorProfileId,
    },
  };
}

/**
 * Accept Better Auth session cookie, `Bearer dbk_live_…`, or `Bearer dbk_at_…`.
 * Prefer Bearer when present (API key before OAuth access token).
 */
export async function requireAuthedUser(
  requiredRoles?: UserRole[],
): Promise<AuthedPrincipal | Response> {
  const headerStore = await headers();
  const authorization = headerStore.get("authorization");
  const apiKey = parseBearerApiKey(authorization);
  if (apiKey) {
    return fromApiKey(apiKey, requiredRoles);
  }
  const oauthToken = parseBearerOauthAccessToken(authorization);
  if (oauthToken) {
    return fromOauthToken(oauthToken, requiredRoles);
  }
  return fromSession(requiredRoles);
}

function isMachineBearer(authorization: string | null): boolean {
  return Boolean(
    parseBearerApiKey(authorization) ||
      parseBearerOauthAccessToken(authorization),
  );
}

/** Session-only gate — partner API keys / OAuth tokens cannot manage credentials. */
export async function requireSessionUser(
  requiredRoles?: UserRole[],
): Promise<AuthedPrincipal | Response> {
  const headerStore = await headers();
  if (isMachineBearer(headerStore.get("authorization"))) {
    return Response.json(
      {
        code: "SESSION_REQUIRED",
        message:
          "Credential management requires a user session, not a Bearer token.",
      },
      { status: 403, headers: { "cache-control": "private, no-store" } },
    );
  }
  return fromSession(requiredRoles);
}

/** Enforce API key / OAuth scopes. Sessions skip scope checks. */
export function requirePrincipalScope(
  principal: AuthedPrincipal,
  scope: string,
): Response | null {
  if (principal.authMethod === "session") return null;
  const scopes =
    principal.apiKey?.scopes ?? principal.oauth?.scopes ?? [];
  if (!apiKeyHasScope(scopes, scope)) {
    return Response.json(
      {
        code: "SCOPE_DENIED",
        message: `Missing required scope: ${scope}`,
      },
      { status: 403, headers: { "cache-control": "private, no-store" } },
    );
  }
  return null;
}
