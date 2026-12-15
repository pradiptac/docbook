import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getDoctorByUserId, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor");

  try {
    requireRoles(ctx.roles, ["DOCTOR", "SUPER_ADMIN"]);
  } catch {
    redirect("/register/doctor");
  }

  const doctor = await getDoctorByUserId(prisma, ctx.me.user.id);
  if (!doctor) redirect("/register/doctor");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Doctor dashboard
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          {doctor.displayName ?? ctx.me.user.name}
        </h1>
        <p className="text-muted-foreground">
          Verification: {doctor.verificationStatus}. Onboarding step:{" "}
          {doctor.onboardingStep}.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link
          href="/register/doctor"
          className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-sm"
        >
          Edit / resume onboarding
        </Link>
        {doctor.verificationStatus === "APPROVED" ? (
          <Link
            href={`/doctor/${doctor.slug}`}
            className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground"
          >
            Public profile
          </Link>
        ) : null}
        <Link
          href="/doctor/associations"
          className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-sm"
        >
          Clinic associations
        </Link>
        <Link
          href="/doctor/subscription"
          className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-sm"
        >
          Subscription
        </Link>
        <Link
          href="/api/v1/doctors/me"
          className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-sm"
        >
          Raw profile JSON
        </Link>
      </div>
      <section className="flex flex-col gap-2 text-sm">
        <h2 className="text-base font-medium">Specialities</h2>
        <p className="text-muted-foreground">
          {doctor.specialities.map((s) => s.speciality.name).join(", ") || "—"}
        </p>
        <h2 className="text-base font-medium">Locations</h2>
        <ul className="text-muted-foreground">
          {doctor.locations.map((l) => (
            <li key={l.id}>
              {l.name}, {l.city}, {l.state} {l.pinCode}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export default function DoctorDashboardPage() {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-3xl flex-1 flex-col gap-6 px-6 py-16">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </main>
  );
}
