import { Suspense } from "react";
import { redirect } from "next/navigation";
import { IndianRupee, Receipt, RotateCcw, Wallet } from "lucide-react";
import { prisma } from "@docbook/database";
import { getOwnedClinic, getPayoutAccount, payoutScheduleNote, providerSettlements } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { KpiCard } from "@/components/ui/kpi-card";
import { ProviderPayouts } from "@/components/payouts/provider-payouts";
import { PayoutAccountForm } from "@/components/payouts/payout-account-form";
import { paiseToInr } from "@/components/payouts/settlement-status";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/payouts");
  // Owners only: staff never see the clinic's bank details.
  const clinic = await getOwnedClinic(prisma, ctx.me.user.id);
  if (!clinic) redirect("/clinic");
  const payee = { kind: "CLINIC" as const, id: clinic.id };
  const [rows, account, scheduleNote] = await Promise.all([
    providerSettlements(prisma, payee),
    getPayoutAccount(prisma, payee),
    payoutScheduleNote(prisma),
  ]);
  const paid = rows.filter((r) => r.status === "PAID");
  const pending = rows.filter((r) => r.status === "DRAFT" || r.status === "APPROVED");
  const sum = (xs: typeof rows, f: (r: (typeof rows)[number]) => number) => xs.reduce((s, r) => s + f(r), 0);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard tone="mint" label="Paid out" value={paiseToInr(sum(paid, (r) => r.netPaise))} hint={`${paid.length} payouts`} icon={<Wallet />} />
        <KpiCard tone="sky" label="On the way" value={paiseToInr(sum(pending, (r) => r.netPaise))} hint={`${pending.length} payouts`} icon={<IndianRupee />} />
        <KpiCard
          tone="lavender"
          label="Fees and GST"
          value={paiseToInr(sum(rows, (r) => r.platformFeePaise + r.gstOnFeePaise))}
          icon={<Receipt />}
        />
        <KpiCard tone="peach" label="Refunds" value={paiseToInr(sum(rows, (r) => r.refundsPaise))} icon={<RotateCcw />} />
      </div>
      <ProviderPayouts
        listId="clinic-payouts"
        rows={rows}
        statementHref="/api/v1/clinics/me/payouts/statement"
        scheduleNote={scheduleNote}
        footnote="Includes online-paid visits booked at your clinic. Net = collected − platform fee − GST on the fee − refunds."
      />
      <PayoutAccountForm endpoint="/api/v1/clinics/me/payout-account" initial={account} />
    </div>
  );
}

export default function ClinicPayoutsPage() {
  return (
    <>
      <PageHeader title="Payouts" description="Money from online-paid visits at your clinic, and where we send it." />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
        <Content />
      </Suspense>
    </>
  );
}
