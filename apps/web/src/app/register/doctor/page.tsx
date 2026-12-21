import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { DoctorOnboardingWizard } from "@/components/doctor/onboarding-wizard";

export const metadata: Metadata = { title: "Register as a doctor", robots: { index: false, follow: true } };

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) {
    redirect("/login?next=/register/doctor");
  }
  return <DoctorOnboardingWizard />;
}

export default function DoctorRegisterPage() {
  return (
    <PageShell chrome="desk" width="lg">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          Doctor onboarding
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Build your professional profile
        </h1>
        <p className="text-muted-foreground">
          Starts on the free plan. Save drafts as you go. Public booking stays
          off until verification is approved.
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
