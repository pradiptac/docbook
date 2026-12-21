import { CalendarClock, Download } from "lucide-react";
import type { SettlementView } from "@docbook/business-logic";
import { SettlementStatusBadge, paiseToInr, periodLabel } from "./settlement-status";

/** A doctor's or clinic's own payouts. */
export function ProviderPayouts({
  rows,
  statementHref,
  scheduleNote,
  footnote,
}: {
  rows: SettlementView[];
  statementHref: string;
  scheduleNote: string | null;
  footnote?: string;
}) {
  return (
    <section className="uv-panel overflow-hidden">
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
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2 font-medium">Period</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 text-right font-medium">Visits</th>
                <th className="px-4 py-2 text-right font-medium">Collected</th>
                <th className="px-4 py-2 text-right font-medium">Fee + GST</th>
                <th className="px-4 py-2 text-right font-medium">Refunds</th>
                <th className="px-4 py-2 text-right font-medium">Net</th>
                <th className="px-4 py-2 font-medium">Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap px-4 py-2">{periodLabel(r.periodStart, r.periodEnd)}</td>
                  <td className="px-4 py-2">
                    <SettlementStatusBadge status={r.status} />
                    {r.status === "ON_HOLD" && r.note ? <p className="mt-0.5 text-xs text-muted-foreground">{r.note}</p> : null}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">{r.paymentCount}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{paiseToInr(r.grossPaise)}</td>
                  <td className="px-4 py-2 text-right tabular-nums text-muted-foreground">
                    {paiseToInr(r.platformFeePaise + r.gstOnFeePaise)}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums text-muted-foreground">
                    {r.refundsPaise ? paiseToInr(r.refundsPaise) : "—"}
                  </td>
                  <td className="px-4 py-2 text-right font-medium tabular-nums">{paiseToInr(r.netPaise)}</td>
                  <td className="px-4 py-2 text-xs text-muted-foreground">
                    {r.reference ?? "—"}
                    {r.paidAt ? (
                      <span className="block">
                        {new Date(r.paidAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}
                      </span>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {footnote ? <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">{footnote}</p> : null}
    </section>
  );
}
