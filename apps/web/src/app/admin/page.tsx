import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getAdminOverview, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/ui/page-header";
import { KpiCard } from "@/components/ui/kpi-card";
import { dayGreeting, todayLongLabel } from "@/lib/greeting";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin");

  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  const overview = await getAdminOverview(prisma);
  const firstName = ctx.me.user.name.split(/\s+/)[0] ?? ctx.me.user.name;

  const cards = [
    {
      label: "Pending doctors",
      value: overview.pendingDoctors,
      href: "/admin/verifications",
    },
    {
      label: "Pending clinics",
      value: overview.pendingClinics,
      href: "/admin/verifications",
    },
    {
      label: "Approved doctors",
      value: overview.approvedDoctors,
      href: "/admin/users",
    },
    {
      label: "Approved clinics",
      value: overview.approvedClinics,
      href: "/admin/users",
    },
    {
      label: "Active subscriptions",
      value: overview.activeSubscriptions,
      href: "/admin/subscriptions",
    },
    { label: "Users", value: overview.users, href: "/admin/users" },
    {
      label: "Payments today",
      value: overview.paymentsToday,
      href: "/admin/payments",
    },
    {
      label: "Appointments today",
      value: overview.appointmentsToday,
      href: "/admin/appointments",
    },
  ];

  return (
    <>
      <PageHeader
        className="uv-fade-up"
        title={`${dayGreeting()}, ${firstName}`}
        description={`Platform overview · ${todayLongLabel()}`}
        actions={
          <Link href="/admin/verifications" className="uv-btn-primary h-10">
            Verifications
          </Link>
        }
      />
      <section className="uv-fade-up-delay grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {cards.map((card) => (
          <Link key={card.label} href={card.href} className="block">
            <KpiCard
              label={card.label}
              value={card.value}
              className="h-full transition-colors hover:bg-black/[.02]"
            />
          </Link>
        ))}
      </section>
    </>
  );
}

export default function AdminPage() {
  return (
    <AppShell area="admin">
      <Suspense
        fallback={<p className="text-muted-foreground">Loading admin…</p>}
      >
        <Content />
      </Suspense>
    </AppShell>
  );
}
