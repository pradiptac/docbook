import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  getOwnedClinic,
  listOpdCounters,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import {
  redirectIfClinicPortalBlocked,
  redirectOnMissingClinicBranch,
} from "@/lib/clinic-portal-redirect";
import { CountersClient } from "./counters-client";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/opd-counters");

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

  let counters: Awaited<ReturnType<typeof listOpdCounters>>;
  try {
    counters = await listOpdCounters(prisma, ctx.me.user.id);
  } catch (error) {
    redirectOnMissingClinicBranch(ctx.roles, error);
  }

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">{clinic.name}</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          OPD counters
        </h1>
        <p className="text-muted-foreground">
          Manage desk counters for walk-in and queue routing.
        </p>
      </div>
      <Link
        href="/clinic"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Back to clinic dashboard
      </Link>
      <div className="uv-fade-up-delay uv-panel p-6">
        <CountersClient initialCounters={counters} />
      </div>
    </>
  );
}

export default function ClinicOpdCountersPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
  );
}
