import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  getOwnedClinic,
  listClinicAssociations,
  requireRoles,
  toAssociationDto,
} from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import {
  redirectIfClinicPortalBlocked,
  redirectOnMissingClinicBranch,
} from "@/lib/clinic-portal-redirect";
import { getTranslator } from "@/lib/i18n/server-t";
import { ClinicAssociationsPanel } from "@/components/associations/clinic-associations-panel";

async function Content() {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/associations");

  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "SUPER_ADMIN"]);
  } catch {
    redirect(
      isClinicStaffOnly(ctx.roles)
        ? "/forbidden?reason=clinic-staff"
        : "/forbidden",
    );
  }

  const clinic = await getOwnedClinic(prisma, ctx.me.user.id);
  const gate = clinicPortalGate({
    roles: ctx.roles,
    hasClinic: clinic != null,
    branchCount: clinic?.branches.length ?? 0,
  });
  redirectIfClinicPortalBlocked(gate);
  if (!clinic) redirect("/forbidden");

  let associations: Awaited<ReturnType<typeof listClinicAssociations>>;
  try {
    associations = await listClinicAssociations(prisma, ctx.me.user.id);
  } catch (error) {
    redirectOnMissingClinicBranch(ctx.roles, error);
  }

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          {clinic.name}
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          {t("portal.doctorAssociations")}
        </h1>
        <p className="text-muted-foreground">
          {t("portal.associationsClinicSupport")}
        </p>
      </div>
      <Link
        href="/clinic"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        {t("portal.backToClinicDashboard")}
      </Link>
      <div className="uv-fade-up-delay uv-panel p-6">
        <ClinicAssociationsPanel
          branches={clinic.branches.map((b) => ({
            id: b.id,
            name: b.name,
            slug: b.slug,
          }))}
          initialRows={associations.map((r) =>
            toAssociationDto(r, { includeInviteTokenHint: true }),
          )}
        />
      </div>
    </>
  );
}

export default function ClinicAssociationsPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
  );
}
