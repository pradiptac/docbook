import Link from "next/link";
import { PageShell } from "@/components/layout/page-shell";
import { MedicalArt } from "@/components/illustrations/medical-art";

export default function NotFound() {
  return (
    <PageShell>
      <div className="uv-fade-up grid items-center gap-8 py-12 sm:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] sm:py-16">
      <MedicalArt name="compass" className="mx-auto max-w-[12rem] sm:order-last sm:max-w-none" />
      <div className="flex flex-col gap-4">
        <p className="uv-label">404</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Page not found
        </h1>
        <p className="text-muted-foreground">
          This doctor, clinic, or page is not available.
        </p>
        <Link href="/search" className="uv-btn-primary h-10 w-fit">
          Search doctors
        </Link>
      </div>
      </div>
    </PageShell>
  );
}
