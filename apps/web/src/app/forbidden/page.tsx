import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { PageShell } from "@/components/layout/page-shell";
import { MedicalArt } from "@/components/illustrations/medical-art";
import { getCurrentUserContext } from "@/lib/session";
import { homePathForRoles } from "@/lib/role-home";

export const metadata: Metadata = { title: "Not allowed", robots: { index: false, follow: false } };

export default function ForbiddenPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <PageShell width="sm" chrome="marketing">
          <p className="text-muted-foreground">Loading…</p>
        </PageShell>
      }
    >
      <ForbiddenContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ForbiddenContent({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const sp = await searchParams;
  const reason = sp.reason ?? "permission";
  const ctx = await getCurrentUserContext();
  const home = ctx ? homePathForRoles(ctx.roles) : "/";

  const clinicStaff = reason === "clinic-staff";
  const title = clinicStaff ? "Owner access required" : "Not allowed";
  const copy = clinicStaff
    ? "This clinic setting is limited to clinic owners. Ask your clinic owner to make the change or grant you access."
    : reason === "admin"
      ? "This area is limited to Super Admins."
      : "You do not have permission to view this page.";

  return (
    <PageShell width="sm" chrome="marketing">
      <div className="flex flex-col gap-4">
        <MedicalArt name="shield" className="max-w-[10rem]" />
        <p className="uv-label">Access</p>
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          {title}
        </h1>
        <p className="text-muted-foreground">{copy}</p>
        <div className="flex flex-wrap gap-3">
          {clinicStaff ? (
            <Link href="/clinic" className="uv-btn-primary h-11">
              Back to clinic dashboard
            </Link>
          ) : ctx ? (
            <Link href={home} className="uv-btn-primary h-11">
              Go to dashboard
            </Link>
          ) : (
            <Link href="/login" className="uv-btn-primary h-11">
              Sign in
            </Link>
          )}
          <Link href="/" className="uv-btn-ghost h-11">
            Home
          </Link>
        </div>
      </div>
    </PageShell>
  );
}
