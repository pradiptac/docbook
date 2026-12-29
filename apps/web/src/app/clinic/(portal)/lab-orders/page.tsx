import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  getOwnedClinic,
  listClinicRecentPatients,
  listLabBoard,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import {
  redirectIfClinicPortalBlocked,
  redirectOnMissingClinicBranch,
} from "@/lib/clinic-portal-redirect";
import { LabClient } from "./lab-client";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/lab-orders");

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

  let orders: Awaited<ReturnType<typeof listLabBoard>>;
  let patients: Awaited<ReturnType<typeof listClinicRecentPatients>>;
  try {
    [orders, patients] = await Promise.all([
      listLabBoard(prisma, ctx.me.user.id, 1000),
      listClinicRecentPatients(prisma, ctx.me.user.id),
    ]);
  } catch (error) {
    redirectOnMissingClinicBranch(ctx.roles, error);
  }

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">{clinic.name}</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Lab orders
        </h1>
        <p className="text-muted-foreground">
          Order tests, mark samples and upload results. Reports go straight to the patient&apos;s health record.
        </p>
      </div>
      <Link
        href="/clinic"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Back to clinic dashboard
      </Link>
      <div className="uv-fade-up-delay">
        <LabClient orders={orders} patients={patients} />
      </div>
    </>
  );
}

export default function ClinicLabOrdersPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
  );
}
