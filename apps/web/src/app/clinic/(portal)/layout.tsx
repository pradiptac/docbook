import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { getCurrentUserContext } from "@/lib/session";
import {
  clinicPortalGate,
  hasClinicPortalRole,
} from "@/lib/clinic-portal";
import {
  getRequestMemberClinic,
  redirectIfClinicPortalBlocked,
} from "@/lib/clinic-portal-redirect";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Persistent shell for clinic portal (public /clinic/[slug] stays outside). */
export default async function ClinicPortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  const ctx = await getCurrentUserContext();
  if (ctx && hasClinicPortalRole(ctx.roles)) {
    const clinic = await getRequestMemberClinic(ctx.me.user.id);
    const gate = clinicPortalGate({
      roles: ctx.roles,
      hasClinic: clinic != null,
      branchCount: clinic?.branches.length ?? 0,
    });
    redirectIfClinicPortalBlocked(gate);
  }

  return <AppShell area="clinic">{children}</AppShell>;
}
