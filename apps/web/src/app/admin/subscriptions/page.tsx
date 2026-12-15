import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  listAdminPlans,
  listAdminSubscriptions,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { AdminNav } from "../admin-nav";
import { GrantPlanForm } from "./grant-form";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/subscriptions");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/login?next=/admin/subscriptions");
  }

  const [subscriptions, plans] = await Promise.all([
    listAdminSubscriptions(prisma),
    listAdminPlans(prisma),
  ]);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Super Admin
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Subscriptions
        </h1>
        <p className="text-muted-foreground">
          Complimentary grants are audited; paid activation still goes through
          webhooks.
        </p>
      </div>
      <AdminNav current="/admin/subscriptions" />
      <GrantPlanForm planCodes={plans.map((p) => p.code)} />
      <section className="uv-fade-up-delay flex flex-col gap-3">
        {subscriptions.map((sub) => (
          <article key={sub.id} className="uv-panel p-5 text-sm">
            <p className="font-heading text-lg font-medium">
              {sub.plan.name} · {sub.status}
            </p>
            <p className="text-muted-foreground">
              {sub.doctor
                ? `Doctor: ${sub.doctor.displayName} (/${sub.doctor.slug})`
                : sub.clinic
                  ? `Clinic: ${sub.clinic.name} (/${sub.clinic.slug})`
                  : "Unscoped"}
            </p>
            <p className="text-muted-foreground">
              Starts {new Date(sub.startsAt).toLocaleString("en-IN")}
              {sub.endsAt
                ? ` · ends ${new Date(sub.endsAt).toLocaleString("en-IN")}`
                : ""}
            </p>
          </article>
        ))}
      </section>
    </>
  );
}

export default function AdminSubscriptionsPage() {
  return (
    <PageShell>
      <Suspense
        fallback={<p className="text-muted-foreground">Loading subscriptions…</p>}
      >
        <Content />
      </Suspense>
    </PageShell>
  );
}
