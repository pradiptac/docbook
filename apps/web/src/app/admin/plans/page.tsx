import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listAdminPlans, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { AdminNav } from "../admin-nav";
import { PlanEditor } from "./plan-editor";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/plans");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/login?next=/admin/plans");
  }

  const plans = await listAdminPlans(prisma);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Super Admin
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Plans & limits
        </h1>
        <p className="text-muted-foreground">
          Catalogue edits apply to new entitlements; issued invoice snapshots stay
          immutable.
        </p>
      </div>
      <AdminNav current="/admin/plans" />
      <section className="uv-fade-up-delay flex flex-col gap-4">
        {plans.map((plan) => (
          <PlanEditor key={plan.id} plan={plan} />
        ))}
      </section>
    </>
  );
}

export default function AdminPlansPage() {
  return (
    <PageShell>
      <Suspense fallback={<p className="text-muted-foreground">Loading plans…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
