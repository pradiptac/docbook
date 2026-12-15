import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getOwnedClinic, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic");

  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"]);
  } catch {
    redirect("/register/clinic");
  }

  const clinic = await getOwnedClinic(prisma, ctx.me.user.id);
  if (!clinic) redirect("/register/clinic");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Clinic dashboard
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">{clinic.name}</h1>
        <p className="text-muted-foreground">
          Verification: {clinic.verificationStatus}. Onboarding step:{" "}
          {clinic.onboardingStep}.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link
          href="/register/clinic"
          className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-sm"
        >
          Edit / resume onboarding
        </Link>
        {clinic.verificationStatus === "APPROVED" ? (
          <Link
            href={`/clinic/${clinic.slug}`}
            className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground"
          >
            Public profile
          </Link>
        ) : null}
        <Link
          href="/clinic/associations"
          className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-sm"
        >
          Doctor associations
        </Link>
        <Link
          href="/clinic/subscription"
          className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-sm"
        >
          Subscription
        </Link>
        <Link
          href="/api/v1/clinics/me"
          className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-sm"
        >
          Raw profile JSON
        </Link>
      </div>
      <section className="flex flex-col gap-2 text-sm">
        <h2 className="text-base font-medium">Branches</h2>
        <ul className="text-muted-foreground">
          {clinic.branches.map((b) => (
            <li key={b.id}>
              {b.isPrimary ? "★ " : ""}
              {b.name}, {b.city}, {b.state} {b.pinCode}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export default function ClinicDashboardPage() {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-3xl flex-1 flex-col gap-6 px-6 py-16">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </main>
  );
}
