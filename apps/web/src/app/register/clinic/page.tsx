import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/session";
import { ClinicOnboardingWizard } from "@/components/clinic/onboarding-wizard";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) {
    redirect("/login?next=/register/clinic");
  }
  return <ClinicOnboardingWizard />;
}

export default function ClinicRegisterPage() {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-12">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Clinic onboarding
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Register your organisation
        </h1>
        <p className="text-muted-foreground">
          Add branches and verification documents. Public listing stays off
          until approval.
        </p>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </main>
  );
}
