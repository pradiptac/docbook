"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ClipboardCopy,
  Download,
  PackageCheck,
  ShoppingCart,
  Truck,
} from "lucide-react";
import type { ReorderRow } from "@docbook/business-logic";
import { formatDate } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "name", header: "Item" },
  { id: "sku", header: "SKU" },
  { id: "why", header: "Why" },
  { id: "stock", header: "In stock", align: "right" },
  { id: "level", header: "Reorder at", align: "right" },
  { id: "use", header: "Used per day", align: "right" },
  { id: "days", header: "Days left", align: "right" },
  { id: "qty", header: "Order quantity", align: "right" },
  { id: "ordered", header: "Ordered on" },
  { id: "actions", header: "Actions", actions: true },
];

/** What to reorder now, with use per day and a suggested quantity; mark ordered and received. */
export function ReorderPanel({ rows }: { rows: ReorderRow[] }) {
  const router = useRouter();
  const [qty, setQty] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const list = () =>
    rows
      .map(
        (r) => `${r.name} (${r.sku}): ${qty[r.id] ?? r.suggestQty} ${r.unit}`,
      )
      .join("\n");

  async function call(id: string, url: string, body: unknown, method = "POST") {
    setBusy(id);
    setNote(null);
    const res = await fetch(url, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    if (!res?.ok)
      setNote(
        (await res?.json().catch(() => null))?.message ?? "Could not update.",
      );
    setBusy(null);
    router.refresh();
  }

  function csv() {
    const lines = [
      [
        "SKU",
        "Item",
        "Unit",
        "In stock",
        "Used per day",
        "Days left",
        "Order qty",
      ].join(","),
    ];
    for (const r of rows) {
      lines.push(
        [
          r.sku,
          `"${r.name.replace(/"/g, '""')}"`,
          r.unit,
          r.quantityOnHand,
          r.usedPerDay ?? "",
          r.daysLeft ?? "",
          qty[r.id] ?? r.suggestQty,
        ].join(","),
      );
    }
    const url = URL.createObjectURL(
      new Blob([lines.join("\n")], { type: "text/csv" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "reorder-list.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const controls = (r: ReorderRow) =>
    r.orderedAt ? (
      <>
        <span className="inline-flex items-center gap-1 text-xs text-hue-sky">
          <Truck className="size-3.5" aria-hidden />
          Ordered {r.orderedQty} on {formatDate(r.orderedAt)}
        </span>
        <button
          type="button"
          className="uv-btn-primary h-8 px-3 text-xs"
          disabled={busy === r.id}
          onClick={() =>
            void call(
              r.id,
              `/api/v1/clinics/me/inventory/${r.id}`,
              { delta: r.orderedQty ?? 0, reason: "received" },
              "PATCH",
            )
          }
        >
          <PackageCheck className="size-3.5" aria-hidden />
          Mark received
        </button>
      </>
    ) : (
      <>
        <input
          type="number"
          min={1}
          inputMode="numeric"
          aria-label={`Quantity to order of ${r.name}`}
          className="uv-input h-8 w-20 text-xs tabular-nums"
          value={qty[r.id] ?? String(r.suggestQty)}
          onChange={(e) =>
            setQty((q) => ({ ...q, [r.id]: e.target.value }))
          }
        />
        <button
          type="button"
          className="uv-btn-secondary h-8 px-3 text-xs"
          disabled={busy === r.id}
          onClick={() =>
            void call(
              r.id,
              `/api/v1/clinics/me/inventory/${r.id}/order`,
              { qty: Number(qty[r.id] ?? r.suggestQty) },
            )
          }
        >
          <Truck className="size-3.5" aria-hidden />
          Mark ordered
        </button>
      </>
    );

  return (
    <section
      id="reorder"
      className="uv-panel flex scroll-mt-24 flex-col gap-3 p-4"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex flex-1 items-center gap-2 whitespace-nowrap text-sm font-semibold">
          <span className="grid size-7 place-items-center rounded-lg bg-hue-peach-soft text-hue-peach">
            <ShoppingCart className="size-4" aria-hidden />
          </span>
          Reorder now
          <span className="rounded-full bg-hue-peach-soft px-2 py-0.5 text-xs font-medium tabular-nums text-hue-peach">
            {rows.length}
          </span>
        </h2>
        {rows.length ? (
          <>
            <button
              type="button"
              className="uv-btn-ghost h-8 px-2 text-xs"
              onClick={() =>
                void navigator.clipboard
                  .writeText(list())
                  .then(() => setNote("Copied the list."))
              }
            >
              <ClipboardCopy className="size-3.5" aria-hidden />
              Copy list
            </button>
            <button
              type="button"
              className="uv-btn-ghost h-8 px-2 text-xs"
              onClick={csv}
            >
              <Download className="size-3.5" aria-hidden />
              CSV
            </button>
          </>
        ) : null}
      </div>
      {rows.length ? (
        <DataList
          listId="clinic-reorder"
          label="Reorder now"
          columns={COLUMNS}
          cardsClassName="flex flex-col gap-2"
          rows={rows.map((r) => ({
            id: r.id,
            cells: {
              name: { v: r.name, node: <span className="font-medium">{r.name}</span> },
              sku: { v: r.sku },
              why: { v: r.why },
              stock: { v: r.quantityOnHand, node: `${r.quantityOnHand} ${r.unit}` },
              level: { v: r.reorderLevel },
              use: { v: r.usedPerDay },
              days: { v: r.daysLeft },
              qty: { v: r.orderedAt ? r.orderedQty : Number(qty[r.id] ?? r.suggestQty) },
              ordered: { v: r.orderedAt ? formatDate(r.orderedAt) : null, sort: r.orderedAt },
              actions: { v: null, node: <span className="flex flex-wrap items-center gap-2">{controls(r)}</span> },
            },
            card: (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5 text-sm">
                <span className="flex min-w-56 flex-1 flex-col">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{r.name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${r.quantityOnHand === 0 || (r.daysLeft ?? 99) <= 3 ? "bg-hue-rose-soft text-hue-rose" : "bg-hue-amber-soft text-hue-amber"}`}
                    >
                      {r.why}
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {r.sku} · {r.quantityOnHand} {r.unit} left · reorder at {r.reorderLevel}
                    {r.usedPerDay != null ? ` · uses about ${r.usedPerDay}/day` : ""}
                  </span>
                </span>
                {controls(r)}
              </div>
            ),
          }))}
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          Nothing to reorder. Items show here when they reach the reorder level
          or will run out within 2 weeks.
        </p>
      )}
      {note ? (
        <p role="status" className="text-xs text-muted-foreground">
          {note}
        </p>
      ) : null}
    </section>
  );
}
