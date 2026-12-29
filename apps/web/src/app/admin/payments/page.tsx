import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getTourismFeeFinance, listAdminPayments, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { TourismFees } from "./tourism-fees";
import { PaymentsTable, type PaymentRow } from "./payments-table";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/payments");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  const [payments, fees] = await Promise.all([listAdminPayments(prisma, { take: 1000 }), getTourismFeeFinance(prisma, ctx.me.user.id)]);

  const initial: PaymentRow[] = payments.map((p) => ({
    id: p.id,
    purpose: p.purpose,
    status: p.status,
    amountPaise: p.amountPaise,
    provider: p.provider,
    providerOrderId: p.providerOrderId,
    refundCount: p.refundCount,
    createdAt: p.createdAt.toISOString(),
  }));

  return (
    <>
      <PageHeader
        className="uv-fade-up"
        eyebrow="Super Admin"
        title="Payments"
        description="Oversight for recent payment records and refunds."
      />
      {fees.count ? <TourismFees data={fees} /> : null}
      <section className="uv-fade-up-delay">
        <PaymentsTable initial={initial} />
      </section>
    </>
  );
}

export default function AdminPaymentsPage() {
  return (
    <Suspense
        fallback={<p className="text-muted-foreground">Loading payments…</p>}
      >
        <Content />
      </Suspense>
  );
}
