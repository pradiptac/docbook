"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck, HandCoins, Percent, PiggyBank, RotateCw, TriangleAlert, Undo2 } from "lucide-react";
import type { TourismFeeFinance } from "@docbook/business-logic";
import { rupees } from "@/components/offers/money";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { KpiCard } from "@/components/ui/kpi-card";
import { formatDate } from "@/lib/format-ist";

const COLUMNS: DataListColumn[] = [
  { id: "amount", header: "Amount (₹)", align: "right" },
  { id: "reference", header: "Trip" },
  { id: "since", header: "Since" },
  { id: "payment", header: "Gateway payment" },
  { id: "actions", header: "Actions", actions: true },
];

/** Coordination fees are DoctorX's own income: kept apart from the visit payments that doctors are paid from. */
export function TourismFees({ data }: { data: TourismFeeFinance }) {
  const router = useRouter();
  const [confirm, dialog] = useConfirm();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function resolve(id: string, amount: string, action: "retry" | "done") {
    const ok = await confirm(
      action === "retry"
        ? { title: `Send ${amount} again?`, description: "First check at the payment gateway that this refund is not there. Otherwise the patient gets it twice.", confirmLabel: "Send again", cancelLabel: "Not now" }
        : { title: `Record ${amount} as refunded?`, description: "Only if you saw this refund at the payment gateway. No money is sent.", confirmLabel: "Record it", cancelLabel: "Not now" },
    );
    if (!ok) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/v1/admin/tourism-fees/${encodeURIComponent(id)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action }),
    }).catch(() => null);
    if (!res?.ok) {
      const body = (await res?.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "That did not work. Try again.");
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <section className="uv-fade-up flex flex-col gap-3">
      {dialog}
      <div>
        <h2 className="text-base font-semibold">Medical travel coordination fees</h2>
        <p className="text-sm text-muted-foreground">DoctorX income since the start. Not part of any doctor or clinic payout.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Collected" value={rupees(data.collectedPaise)} hint={`${data.count} paid`} tone="mint" icon={<HandCoins aria-hidden />} />
        <KpiCard label="GST in collected" value={rupees(data.gstPaise)} tone="amber" icon={<Percent aria-hidden />} />
        <KpiCard label="Refunded" value={rupees(data.refundedPaise)} tone="lavender" icon={<Undo2 aria-hidden />} />
        <KpiCard label="Kept, with GST" value={rupees(data.keptPaise)} tone="teal" icon={<PiggyBank aria-hidden />} />
      </div>
      {data.checks.length ? (
        <div className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <TriangleAlert className="size-4 text-warning" aria-hidden />
            Refunds that did not go through
          </h3>
          <DataList
            listId="admin-travel-fee-refunds"
            label="Refunds that did not go through"
            columns={COLUMNS}
            cardsClassName="flex flex-col divide-y divide-border"
            rows={data.checks.map((c) => {
              const buttons = (
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} className="uv-btn-primary h-9 gap-1.5 px-3 text-sm max-md:min-h-11" onClick={() => void resolve(c.id, rupees(c.leftPaise), "retry")}>
                    <RotateCw className="size-4" aria-hidden />
                    Send again
                  </button>
                  <button type="button" disabled={busy} className="uv-btn-secondary h-9 gap-1.5 px-3 text-sm max-md:min-h-11" onClick={() => void resolve(c.id, rupees(c.leftPaise), "done")}>
                    <CheckCheck className="size-4" aria-hidden />
                    Already refunded
                  </button>
                </div>
              );
              return {
                id: c.id,
                cells: {
                  amount: { v: c.leftPaise / 100, node: rupees(c.leftPaise) },
                  reference: { v: c.reference },
                  since: { v: c.since ? formatDate(c.since) : null, sort: c.since },
                  payment: { v: c.providerPaymentId },
                  actions: { v: null, node: buttons },
                },
                card: (
                  <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0 text-sm">
                      <p className="font-medium tabular-nums">
                        {rupees(c.leftPaise)}
                        {c.reference ? ` · ${c.reference}` : ""}
                      </p>
                      <p className="text-xs break-all text-muted-foreground tabular-nums">{[c.since ? formatDate(c.since) : null, c.providerPaymentId].filter(Boolean).join(" · ")}</p>
                    </div>
                    {buttons}
                  </div>
                ),
              };
            })}
          />
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </section>
  );
}
