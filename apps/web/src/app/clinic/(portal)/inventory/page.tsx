import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  getOwnedClinic,
  listInventoryItems,
  reorderPlan,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import {
  redirectIfClinicPortalBlocked,
  redirectOnMissingClinicBranch,
} from "@/lib/clinic-portal-redirect";
import { InventoryClient } from "./inventory-client";
import { ReorderPanel } from "@/components/engagement/reorder-panel";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/inventory");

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

  let items: Awaited<ReturnType<typeof listInventoryItems>>;
  let reorder: Awaited<ReturnType<typeof reorderPlan>>;
  try {
    [items, reorder] = await Promise.all([
      listInventoryItems(prisma, ctx.me.user.id),
      reorderPlan(prisma, ctx.me.user.id),
    ]);
  } catch (error) {
    redirectOnMissingClinicBranch(ctx.roles, error);
  }

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">{clinic.name}</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Inventory
        </h1>
        <p className="text-muted-foreground">
          Track stock, reorder levels and expiry dates. You get an alert when something runs low or is about to expire.
        </p>
      </div>
      <Link
        href="/clinic"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Back to clinic dashboard
      </Link>
      <ReorderPanel rows={reorder} />
      <div className="uv-fade-up-delay uv-panel p-6">
        <InventoryClient initialItems={items} />
      </div>
    </>
  );
}

export default function ClinicInventoryPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
      <Content />
    </Suspense>
  );
}
