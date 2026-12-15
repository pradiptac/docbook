import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/session";
import { DoctorOnboardingWizard } from "@/components/doctor/onboarding-wizard";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) {
    redirect("/login?next=/register/doctor");
  }
  return <DoctorOnboardingWizard />;
}

export default function DoctorRegisterPage() {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-12">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Doctor onboarding
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Build your professional profile
        </h1>
        <p className="text-muted-foreground">
          Save drafts as you go. Public booking stays off until verification is
          approved.
        </p>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </main>
  );
}
