import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listLabBookingsAdmin, listLabsAdmin, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { LabsAdminClient } from "./labs-admin-client";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/labs");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const [labs, orders] = await Promise.all([listLabsAdmin(prisma), listLabBookingsAdmin(prisma)]);
  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Super Admin · Lab tests</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">Partner labs and orders</h1>
        <p className="max-w-2xl text-muted-foreground">
          Turn a clinic into a partner lab so its staff can list tests and packages. Patients book and pay first; the lab
          moves each order on and uploads the report, which lands in the patient&apos;s health record.
        </p>
      </div>
      <LabsAdminClient labs={labs} orders={orders} />
    </>
  );
}

export default function AdminLabsPage() {
  return (
    <Suspense fallback={<p className="min-h-[60vh] text-muted-foreground">Loading…</p>}>
      <Content />
    </Suspense>
  );
}
