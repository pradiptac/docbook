import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { AdminNav } from "../admin-nav";
import { SandboxManager } from "./sandbox-manager";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/sandbox");

  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/login?next=/admin/sandbox");
  }

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Super Admin
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Sandbox tenants
        </h1>
        <p className="text-muted-foreground">
          Disposable clinics with API keys, sample webhooks, and a public
          catcher for partner integration testing.
        </p>
      </div>
      <AdminNav current="/admin/sandbox" />
      <div className="uv-fade-up-delay">
        <SandboxManager />
      </div>
    </>
  );
}

export default function AdminSandboxPage() {
  return (
    <PageShell>
      <Suspense
        fallback={<p className="text-muted-foreground">Loading sandbox…</p>}
      >
        <Content />
      </Suspense>
    </PageShell>
  );
}
