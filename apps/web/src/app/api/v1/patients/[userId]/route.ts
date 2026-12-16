import { connection } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@docbook/database";
import {
  AuthorizationError,
  getMePayload,
  requireUserResourceAccess,
} from "@docbook/business-logic";
import { auth } from "@/lib/auth";

type RouteContext = {
  params: Promise<{ userId: string }>;
};

/**
 * Example protected resource: patient profile ownership check.
 * Cross-user access must fail unless SUPER_ADMIN.
 */
export async function GET(_request: Request, context: RouteContext) {
  await connection();
  const { userId } = await context.params;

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

  try {
    requireUserResourceAccess(session.user.id, userId, me.roles);
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return Response.json(
        { code: error.code, message: error.message },
        { status: error.status, headers: { "cache-control": "private, no-store" } },
      );
    }
    throw error;
  }

  const profile = await prisma.patientProfile.findUnique({
    where: { userId },
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  if (!profile) {
    return Response.json(
      { code: "NOT_FOUND", message: "Patient profile not found." },
      { status: 404, headers: { "cache-control": "private, no-store" } },
    );
  }

  return Response.json(
    {
      id: profile.id,
      userId: profile.userId,
      name: profile.user.name,
      email: profile.user.email,
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}
