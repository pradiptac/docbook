import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  getOwnedClinic,
  listInventoryItems,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { AppShell } from "@/components/layout/app-shell";
import { InventoryClient } from "./inventory-client";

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
  if (!clinic) redirect("/register/clinic");

  const items = await listInventoryItems(prisma, ctx.me.user.id);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">{clinic.name}</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Inventory
        </h1>
        <p className="text-muted-foreground">
          Track clinic stock and reorder levels.
        </p>
      </div>
      <Link
        href="/clinic"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Back to clinic dashboard
      </Link>
      <div className="uv-fade-up-delay uv-panel p-6">
        <InventoryClient initialItems={items} />
      </div>
    </>
  );
}

export default function ClinicInventoryPage() {
  return (
    <AppShell area="clinic">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </AppShell>
  );
}
