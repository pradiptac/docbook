import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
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
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Patient area
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Hello, {ctx.me.user.name}
        </h1>
        <p className="text-muted-foreground">
          Roles: {ctx.roles.join(", ")}. Booking flows arrive in later phases.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link
          href="/api/v1/me"
          className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-sm"
        >
          View /api/v1/me
        </Link>
        <form action={signOutAction}>
          <button
            type="submit"
            className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground"
          >
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}

export default function PatientHomePage() {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-3xl flex-1 flex-col gap-6 px-6 py-16">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <PatientHomeContent />
      </Suspense>
    </main>
  );
}
