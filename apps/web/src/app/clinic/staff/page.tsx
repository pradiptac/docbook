import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { AppShell } from "@/components/layout/app-shell";
import { ClinicStaffClient } from "./staff-client";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/staff");
  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "SUPER_ADMIN"]);
  } catch {
    redirect(
      isClinicStaffOnly(ctx.roles)
        ? "/forbidden?reason=clinic-staff"
        : "/forbidden",
    );
  }
  return <ClinicStaffClient />;
}

export default function ClinicStaffPage() {
  return (
    <AppShell area="clinic">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </AppShell>
  );
}
