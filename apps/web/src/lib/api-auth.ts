import { headers } from "next/headers";
import { prisma } from "@docbook/database";
import {
  AuthorizationError,
  EntitlementError,
  getMePayload,
  requireRoles,
} from "@docbook/business-logic";
import type { MeResponse, UserRole } from "@docbook/shared-types";
import { auth } from "@/lib/auth";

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

export async function requireAuthedUser(requiredRoles?: UserRole[]): Promise<
  | {
      userId: string;
      me: MeResponse;
      roles: UserRole[];
    }
  | Response
> {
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

  return { userId: session.user.id, me, roles: me.roles };
}
