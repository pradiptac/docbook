import { PageShell } from "@/components/layout/page-shell";
import { SupportForm } from "./support-form";

export default function SupportPage() {
  return (
    <PageShell width="md" chrome="desk">
      <div className="uv-fade-up flex flex-col gap-2">
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Support
        </h1>
        <p className="text-muted-foreground">
          Tell us what’s going wrong — bookings, accounts, or clinic onboarding.
        </p>
      </div>
      <div className="uv-fade-up-delay">
        <SupportForm />
      </div>
    </PageShell>
  );
}
