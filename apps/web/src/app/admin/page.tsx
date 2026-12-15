import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getAdminOverview, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { AdminNav } from "./admin-nav";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin");

  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/login?next=/admin");
  }

  const overview = await getAdminOverview(prisma);

  const cards = [
    { label: "Pending doctors", value: overview.pendingDoctors },
    { label: "Pending clinics", value: overview.pendingClinics },
    { label: "Approved doctors", value: overview.approvedDoctors },
    { label: "Approved clinics", value: overview.approvedClinics },
    { label: "Active subscriptions", value: overview.activeSubscriptions },
    { label: "Users", value: overview.users },
    { label: "Payments today", value: overview.paymentsToday },
    { label: "Appointments today", value: overview.appointmentsToday },
  ];

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Super Admin
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Platform overview
        </h1>
        <p className="text-muted-foreground">
          Verification queues, plans, and audit coverage for Docbook ops.
        </p>
      </div>
      <AdminNav current="/admin" />
      <section className="uv-fade-up-delay grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="uv-panel p-5">
            <p className="text-sm text-muted-foreground">{card.label}</p>
            <p className="mt-2 font-heading text-3xl font-semibold">
              {card.value}
            </p>
          </div>
        ))}
      </section>
    </>
  );
}

export default function AdminPage() {
  return (
    <PageShell>
      <Suspense
        fallback={<p className="text-muted-foreground">Loading admin…</p>}
      >
        <Content />
      </Suspense>
    </PageShell>
  );
}
