import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@docbook/database";
import { getMePayload } from "@docbook/business-logic";
import type { MeResponse, UserRole } from "@docbook/shared-types";

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

export async function requireSession() {
  const session = await getSession();
  if (!session) {
    return null;
  }
  return session;
}

export async function getCurrentUserContext(): Promise<{
  session: NonNullable<Awaited<ReturnType<typeof getSession>>>;
  me: MeResponse;
  roles: UserRole[];
} | null> {
  const session = await getSession();
  if (!session) return null;

  const me = await getMePayload(prisma, session.user.id);
  if (!me) return null;

  return { session, me, roles: me.roles };
}
