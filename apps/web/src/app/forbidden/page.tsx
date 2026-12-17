import { Suspense } from "react";
import Link from "next/link";
import { PageShell } from "@/components/layout/page-shell";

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
  const copy =
    reason === "admin"
      ? "This area is limited to Super Admins."
      : "You do not have permission to view this page.";

  return (
    <PageShell width="sm" chrome="marketing">
      <div className="flex flex-col gap-4">
        <p className="uv-label">Access</p>
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          Not allowed
        </h1>
        <p className="text-muted-foreground">{copy}</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/patient" className="uv-btn-primary h-11">
            Go to account
          </Link>
          <Link href="/" className="uv-btn-ghost h-11">
            Home
          </Link>
        </div>
      </div>
    </PageShell>
  );
}
