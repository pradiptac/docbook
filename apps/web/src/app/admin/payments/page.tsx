import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listAdminPayments, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { AdminNav } from "../admin-nav";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/payments");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/login?next=/admin/payments");
  }

  const payments = await listAdminPayments(prisma);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Super Admin
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Payments
        </h1>
        <p className="text-muted-foreground">
          Oversight for recent payment records and refunds.
        </p>
      </div>
      <AdminNav current="/admin/payments" />
      <section className="uv-fade-up-delay flex flex-col gap-2">
        {payments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No payments yet.</p>
        ) : (
          payments.map((p) => (
            <article key={p.id} className="uv-panel p-4 text-sm">
              <p className="font-medium">
                {p.purpose} · {p.status} · ₹{(p.amountPaise / 100).toFixed(0)}
              </p>
              <p className="text-muted-foreground">
                {p.provider}
                {p.providerOrderId ? ` · order ${p.providerOrderId}` : ""}
                {p.refundCount ? ` · refunds ${p.refundCount}` : ""}
                {" · "}
                {new Date(p.createdAt).toLocaleString("en-IN")}
              </p>
            </article>
          ))
        )}
      </section>
    </>
  );
}

export default function AdminPaymentsPage() {
  return (
    <PageShell>
      <Suspense
        fallback={<p className="text-muted-foreground">Loading payments…</p>}
      >
        <Content />
      </Suspense>
    </PageShell>
  );
}
