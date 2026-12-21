import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { ClinicOnboardingWizard } from "@/components/clinic/onboarding-wizard";

export const metadata: Metadata = { title: "Register your clinic", robots: { index: false, follow: true } };

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) {
    redirect("/login?next=/register/clinic");
  }
  return <ClinicOnboardingWizard />;
}

export default function ClinicRegisterPage() {
  return (
    <PageShell chrome="desk" width="lg">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          Clinic onboarding
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Register your organisation
        </h1>
        <p className="text-muted-foreground">
          Starts on the free plan. Add branches and verification documents.
          Public listing stays off until approval.
        </p>
      </div>
      <div className="uv-fade-up-delay uv-panel p-6 sm:p-8">
        <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
          <Content />
        </Suspense>
      </div>
    </PageShell>
  );
}
