import { cache } from "react";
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

/** Memoized per request: header, side nav, and page content share one lookup. */
export const getCurrentUserContext = cache(
  async (): Promise<{
    session: NonNullable<Awaited<ReturnType<typeof getSession>>>;
    me: MeResponse;
    roles: UserRole[];
  } | null> => {
    const session = await getSession();
    if (!session) return null;

    const me = await getMePayload(prisma, session.user.id);
    if (!me) return null;

    return { session, me, roles: me.roles };
  },
);

/** A doctor's PA or assistant who is not a doctor themselves (limited doctor portal). */
export function isDoctorAssistantOnly(roles: readonly UserRole[]): boolean {
  return roles.includes("DOCTOR_ASSISTANT") && !roles.includes("DOCTOR") && !roles.includes("SUPER_ADMIN");
}

/** Clinic staff without owner/admin rights (owner-only nav and pages hidden). */
export function isClinicStaffOnly(roles: readonly UserRole[]): boolean {
  return (
    roles.includes("CLINIC_STAFF") &&
    !roles.includes("CLINIC_OWNER") &&
    !roles.includes("SUPER_ADMIN")
  );
}
