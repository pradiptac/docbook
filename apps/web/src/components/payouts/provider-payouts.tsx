import { CalendarClock, Download } from "lucide-react";
import type { SettlementView } from "@docbook/business-logic";
import { SettlementStatusBadge, paiseToInr, periodLabel, settlementLabel } from "./settlement-status";
import { formatDate } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "period", header: "Period" },
  { id: "status", header: "Status" },
  { id: "visits", header: "Visits", align: "right" },
  { id: "collected", header: "Collected (₹)", align: "right" },
  { id: "fee", header: "Fee + GST (₹)", align: "right" },
  { id: "refunds", header: "Refunds (₹)", align: "right" },
  { id: "net", header: "Net (₹)", align: "right" },
  { id: "reference", header: "Reference" },
  { id: "paid", header: "Paid on" },
  { id: "note", header: "Note", hiddenByDefault: true },
];

/** A doctor's or clinic's own payouts. */
export function ProviderPayouts({
    rows,
  listId,
  statementHref,
  scheduleNote,
  footnote,
}: {
    rows: SettlementView[];
  listId: string;
  statementHref: string;
  scheduleNote: string | null;
  footnote?: string;
}) {
  return (
        <section className="uv-panel">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-sm font-semibold">Payouts</h2>
          {scheduleNote ? (
            <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarClock className="size-3.5 text-hue-teal" aria-hidden /> {scheduleNote}
            </p>
          ) : null}
        </div>
        {rows.length ? (
          <a href={statementHref} className="uv-btn-secondary h-8 gap-1.5 px-3 text-xs" download>
            <Download className="size-3.5" aria-hidden /> Statement CSV
          </a>
        ) : null}
      </div>
      {rows.length === 0 ? (
        <p className="p-6 text-center text-sm text-muted-foreground">
          No payouts yet. Online-paid visits are added to a payout after each period closes.
        </p>
      ) : (
        <DataList
          className="p-4"
          listId={listId}
          label="Payouts"
          columns={COLUMNS}
          rows={rows.map((r) => ({
            id: r.id,
            cells: {
              period: { v: periodLabel(r.periodStart, r.periodEnd), sort: r.periodStart },
              status: {
                v: settlementLabel(r.status),
                node: (
                  <>
                    <SettlementStatusBadge status={r.status} />
                    {r.status === "ON_HOLD" && r.note ? <p className="mt-0.5 text-xs text-muted-foreground">{r.note}</p> : null}
                  </>
                ),
              },
              visits: { v: r.paymentCount },
              collected: { v: r.grossPaise / 100, node: paiseToInr(r.grossPaise) },
              fee: { v: (r.platformFeePaise + r.gstOnFeePaise) / 100, node: paiseToInr(r.platformFeePaise + r.gstOnFeePaise) },
              refunds: { v: r.refundsPaise ? r.refundsPaise / 100 : null, node: r.refundsPaise ? paiseToInr(r.refundsPaise) : undefined },
              net: { v: r.netPaise / 100, node: <span className="font-medium">{paiseToInr(r.netPaise)}</span> },
              reference: { v: r.reference },
              paid: { v: r.paidAt ? formatDate(r.paidAt) : null, sort: r.paidAt },
              note: { v: r.status === "ON_HOLD" ? r.note : null },
            },
          }))}
        />
      )}
      {footnote ? <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">{footnote}</p> : null}
    </section>
  );
}
