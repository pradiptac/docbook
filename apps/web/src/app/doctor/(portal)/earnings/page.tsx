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
import { formatDate } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const PAYMENT_COLUMNS: DataListColumn[] = [
  { id: "date", header: "Date" },
  { id: "patient", header: "Patient" },
  { id: "status", header: "Status" },
  { id: "amount", header: "Amount (₹)", align: "right" },
  { id: "fee", header: "Fee (₹)", align: "right" },
  { id: "refund", header: "Refund (₹)", align: "right" },
  { id: "invoice", header: "Invoice" },
];

type SP = Promise<Record<string, string | string[] | undefined>>;

const monthName = (m: string) =>
  new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
const when = (iso: string) => formatDate(iso);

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

            <section className="uv-panel">
        <h2 className="flex items-baseline justify-between gap-2 border-b border-border px-4 py-3 text-sm font-semibold">
          Payments
          <span className="text-xs font-normal text-muted-foreground tabular-nums">{data.payments.length} in this period</span>
        </h2>
        {data.payments.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">No payments in this period. Paid bookings show up here.</p>
        ) : (
                    <div className="p-4">
            <DataList
              listId="doctor-payments"
              label="Payments"
              columns={PAYMENT_COLUMNS}
              rows={data.payments.map((p) => ({
                id: p.id,
                cells: {
                  date: { v: when(p.at), sort: p.at },
                  patient: { v: p.patient },
                  status: { v: STATUS[p.status] ?? p.status },
                  amount: { v: p.amountPaise / 100, node: inr(p.amountPaise) },
                  fee: { v: p.feePaise / 100, node: inr(p.feePaise) },
                  refund: { v: p.refundedPaise ? p.refundedPaise / 100 : null, node: p.refundedPaise ? inr(p.refundedPaise) : undefined },
                  invoice: {
                    v: p.invoiceNumber,
                    node: p.invoiceNumber ? (
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <FileText className="size-3.5 text-brand" aria-hidden />
                        {p.invoiceNumber}
                      </span>
                    ) : undefined,
                  },
                },
              }))}
            />
          </div>
        )}
      </section>

      <ProviderPayouts
        listId="doctor-payouts"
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
