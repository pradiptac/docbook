import type { Metadata } from "next";
import { PageShell } from "@/components/layout/page-shell";
import { MedicalArt } from "@/components/illustrations/medical-art";
import { SupportForm } from "./support-form";

export const metadata: Metadata = {
  title: "Support",
  description: "Get help with bookings, payments, video visits and your Docbook account.",
  alternates: { canonical: "/support" },
  openGraph: { title: "Support", url: "/support", type: "website" },
};

export default function SupportPage() {
  return (
    <PageShell width="md" chrome="desk">
      <div className="uv-fade-up grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_11rem]">
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Support
        </h1>
        <p className="text-muted-foreground">
          Tell us what’s going wrong — bookings, accounts, or clinic onboarding.
        </p>
      </div>
      <MedicalArt name="chat" className="hidden sm:block" />
      </div>
      <div className="uv-fade-up-delay">
        <SupportForm />
      </div>
    </PageShell>
  );
}
