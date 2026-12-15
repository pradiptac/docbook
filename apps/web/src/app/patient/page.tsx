import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { signOutAction } from "./actions";

async function PatientHomeContent() {
  const ctx = await getCurrentUserContext();
  if (!ctx) {
    redirect("/login");
  }

  try {
    requireRoles(ctx.roles, [
      "PATIENT",
      "DOCTOR",
      "CLINIC_OWNER",
      "CLINIC_STAFF",
      "SUPER_ADMIN",
    ]);
  } catch {
    redirect("/login");
  }

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Patient area
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Hello, {ctx.me.user.name}
        </h1>
        <p className="text-muted-foreground">
          Roles: {ctx.roles.join(", ")}.
        </p>
      </div>
      <div className="uv-fade-up-delay uv-panel flex flex-wrap gap-3 p-5">
        <Link href="/search" className="uv-btn-primary h-10">
          Find care
        </Link>
        <Link href="/patient/appointments" className="uv-btn-ghost h-10">
          My appointments
        </Link>
        <Link href="/patient/family" className="uv-btn-ghost h-10">
          Family members
        </Link>
        <Link href="/register/doctor" className="uv-btn-ghost h-10">
          Doctor onboarding
        </Link>
        <Link href="/register/clinic" className="uv-btn-ghost h-10">
          Clinic onboarding
        </Link>
        {ctx.roles.includes("SUPER_ADMIN") ? (
          <Link href="/admin" className="uv-btn-ghost h-10">
            Admin panel
          </Link>
        ) : null}
        <Link href="/api/v1/me" className="uv-btn-ghost h-10">
          View /api/v1/me
        </Link>
        <form action={signOutAction}>
          <button type="submit" className="uv-btn-ghost h-10">
            Sign out
          </button>
        </form>
      </div>
    </>
  );
}

export default function PatientHomePage() {
  return (
    <PageShell width="lg">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <PatientHomeContent />
      </Suspense>
    </PageShell>
  );
}
