import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Download, FileText, IndianRupee, Receipt, RotateCcw, Wallet } from "lucide-react";
import { prisma } from "@docbook/database";
import {
  doctorEarnings,
  doctorPayee,
  getPayoutAccount,
  payoutScheduleNote,
  providerSettlements,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard, inr } from "@/components/engagement/stat-card";
import { ProviderPayouts } from "@/components/payouts/provider-payouts";
import { PayoutAccountForm } from "@/components/payouts/payout-account-form";
import { DateRangeFilter } from "@/components/ui/date-range-filter";
import { parseDateRange, rangeQuery } from "@/lib/date-range";

type SP = Promise<Record<string, string | string[] | undefined>>;

const monthName = (m: string) =>
  new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });
const when = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

const STATUS: Record<string, string> = {
  PAID: "Paid",
  PARTIALLY_REFUNDED: "Part refunded",
  REFUNDED: "Refunded",
  REFUND_PENDING: "Refund pending",
  FAILED: "Failed",
  PENDING: "Pending",
};

async function Content({ searchParams }: { searchParams: SP }) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/earnings");
  const range = parseDateRange(await searchParams);
  const data = await doctorEarnings(prisma, ctx.me.user.id, 6, undefined, range).catch(() => null);
  if (!data) redirect("/register/doctor");
  const payee = await doctorPayee(prisma, ctx.me.user.id);
  const [settlements, account, scheduleNote] = await Promise.all([
    providerSettlements(prisma, payee),
    getPayoutAccount(prisma, payee),
    payoutScheduleNote(prisma),
  ]);
  const max = Math.max(1, ...data.months.map((m) => m.grossPaise));
  const t = data.totals;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-border bg-card p-4">
        <DateRangeFilter
          key={`${range.preset}-${range.fromDay}-${range.toDay}`}
          preset={range.preset}
          fromDay={range.fromDay}
          toDay={range.toDay}
          maxDay={range.today}
        />
        <p className="text-sm text-muted-foreground">
          Showing <span className="font-medium text-foreground tabular-nums">{range.label}</span>
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Collected" value={inr(t.grossPaise)} icon={IndianRupee} hint={`${t.count} payments`} />
        <StatCard label="Platform fees" value={inr(t.feesPaise)} icon={Receipt} />
        <StatCard label="Refunds" value={inr(t.refundsPaise)} icon={RotateCcw} />
        <StatCard label="Net to you" value={inr(t.netPaise)} icon={Wallet} />
      </div>

      <section className="uv-panel flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">By month</h2>
          <a href={`/api/v1/me/earnings/export?${rangeQuery(range)}`} className="uv-btn-secondary h-8 gap-1.5 px-3 text-xs" download>
            <Download className="size-3.5" aria-hidden /> Export CSV
          </a>
        </div>
        <div className="overflow-x-auto">
        <div
          className="grid items-end gap-2 sm:gap-4"
          style={{ gridTemplateColumns: `repeat(${data.months.length}, minmax(56px, 1fr))` }}
          role="img"
          aria-label={`Monthly collections, ${range.label}`}
        >
          {data.months.map((m) => (
            <div key={m.month} className="flex flex-col items-center gap-1.5">
              <span className="text-[11px] tabular-nums text-muted-foreground">{m.netPaise ? inr(m.netPaise) : "—"}</span>
              <div className="flex h-28 w-full items-end">
                <div
                  className="w-full rounded-t-md bg-brand/80"
                  style={{ height: `${Math.max(m.grossPaise ? 6 : 2, (m.grossPaise / max) * 100)}%`, opacity: m.grossPaise ? 1 : 0.25 }}
                />
              </div>
              <span className="text-xs text-muted-foreground">{monthName(m.month)}</span>
            </div>
          ))}
        </div>
        </div>
      </section>

      <section className="uv-panel overflow-hidden">
        <h2 className="flex items-baseline justify-between gap-2 border-b border-border px-4 py-3 text-sm font-semibold">
          Payments
          <span className="text-xs font-normal text-muted-foreground tabular-nums">{data.payments.length} in this period</span>
        </h2>
        {data.payments.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">No payments in this period. Paid bookings show up here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Date</th>
                  <th className="px-4 py-2 font-medium">Patient</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 text-right font-medium">Amount</th>
                  <th className="px-4 py-2 text-right font-medium">Fee</th>
                  <th className="px-4 py-2 text-right font-medium">Refund</th>
                  <th className="px-4 py-2 font-medium">Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.payments.map((p) => (
                  <tr key={p.id}>
                    <td className="whitespace-nowrap px-4 py-2">{when(p.at)}</td>
                    <td className="px-4 py-2">{p.patient}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-xs text-muted-foreground">{STATUS[p.status] ?? p.status}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{inr(p.amountPaise)}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-muted-foreground">{inr(p.feePaise)}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-muted-foreground">{p.refundedPaise ? inr(p.refundedPaise) : "—"}</td>
                    <td className="px-4 py-2">
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        {p.invoiceNumber ? <FileText className="size-3.5 text-brand" aria-hidden /> : null}
                        {p.invoiceNumber ?? "—"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ProviderPayouts
        rows={settlements}
        statementHref="/api/v1/me/payouts/statement"
        scheduleNote={scheduleNote}
        footnote="Visits booked through a clinic are paid out to the clinic. Net = collected − platform fee − GST on the fee − refunds."
      />
      <PayoutAccountForm endpoint="/api/v1/me/payout-account" initial={account} />
    </div>
  );
}

export default function DoctorEarningsPage({ searchParams }: { searchParams: SP }) {
  return (
    <>
      <PageHeader title="Earnings" description="What patients paid, fees and refunds for the period you pick, and your payouts." />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
