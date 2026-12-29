import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  listAdminPlans,
  listAdminSubscriptions,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { StatusBadge } from "@/components/ui/status-badge";
import { fmtDateTime, getStatusMeta } from "@/lib/status";
import { GrantPlanForm } from "./grant-form";

const COLUMNS: DataListColumn[] = [
  { id: "owner", header: "Name" },
  { id: "kind", header: "Kind" },
  { id: "plan", header: "Plan" },
  { id: "starts", header: "Starts" },
  { id: "ends", header: "Ends" },
  { id: "status", header: "Status" },
];

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/subscriptions");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  const [subscriptions, plans] = await Promise.all([
    listAdminSubscriptions(prisma, { take: 1000 }),
    listAdminPlans(prisma),
  ]);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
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
      <GrantPlanForm planCodes={plans.map((p) => p.code)} />
      <section className="uv-fade-up-delay">
        <DataList
          listId="admin-subscriptions"
          label="Subscriptions"
          columns={COLUMNS}
          rows={subscriptions.map((sub) => {
            const owner = sub.doctor
              ? {
                  kind: "Doctor",
                  name: sub.doctor.displayName || sub.doctor.slug,
                  href: `/doctor/${sub.doctor.slug}`,
                }
              : sub.clinic
                ? {
                    kind: "Clinic",
                    name: sub.clinic.name,
                    href: `/clinic/${sub.clinic.slug}`,
                  }
                : null;
            return {
              id: sub.id,
              cells: {
                owner: {
                  v: owner?.name ?? "Unassigned",
                  node: owner ? (
                    <Link href={owner.href} className="font-medium hover:underline">
                      {owner.name}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">Unassigned</span>
                  ),
                },
                kind: { v: owner?.kind },
                plan: { v: sub.plan.name },
                starts: { v: fmtDateTime(sub.startsAt), sort: new Date(sub.startsAt).getTime() },
                ends: sub.endsAt
                  ? { v: fmtDateTime(sub.endsAt), sort: new Date(sub.endsAt).getTime() }
                  : { v: null },
                status: { v: getStatusMeta(sub.status).label, node: <StatusBadge status={sub.status} /> },
              },
              card: (
                <article className="uv-panel flex flex-wrap items-start gap-x-4 gap-y-2 p-5 text-sm">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {owner ? (
                        <Link
                          href={owner.href}
                          className="truncate font-heading text-lg font-semibold hover:underline"
                        >
                          {owner.name}
                        </Link>
                      ) : (
                        <span className="font-heading text-lg font-semibold text-muted-foreground">
                          Unassigned
                        </span>
                      )}
                      {owner ? (
                        <span className="rounded-full bg-foreground/[.06] px-2 py-0.5 text-xs text-muted-foreground">
                          {owner.kind}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-muted-foreground">
                      <span className="font-medium text-foreground">
                        {sub.plan.name}
                      </span>
                      {" · "}
                      Starts {fmtDateTime(sub.startsAt)}
                      {sub.endsAt ? ` · ends ${fmtDateTime(sub.endsAt)}` : ""}
                    </p>
                  </div>
                  <StatusBadge status={sub.status} />
                </article>
              ),
            };
          })}
          empty={
            <p className="uv-panel p-5 text-sm text-muted-foreground">
              No subscriptions yet.
            </p>
          }
        />
      </section>
    </>
  );
}

export default function AdminSubscriptionsPage() {
  return (
    <Suspense
      fallback={<p className="text-muted-foreground">Loading subscriptions…</p>}
    >
      <Content />
    </Suspense>
  );
}
