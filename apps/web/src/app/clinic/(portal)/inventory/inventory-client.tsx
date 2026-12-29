"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CalendarClock, Minus, PackagePlus, Plus } from "lucide-react";
import { formatDateKey } from "@/lib/format-ist";
import { DateField } from "@/components/forms/date-field";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "name", header: "Name" },
  { id: "sku", header: "SKU / code" },
  { id: "qty", header: "In stock", align: "right" },
  { id: "unit", header: "Unit" },
  { id: "reorder", header: "Reorder at", align: "right" },
  { id: "expiry", header: "Expiry date" },
  { id: "status", header: "Status" },
];

type Item = {
  id: string;
  sku: string;
  name: string;
  unit: string;
  quantityOnHand: number;
  reorderLevel: number;
  lowStock?: boolean;
  expiryDate?: string | Date | null;
  expiringSoon?: boolean;
  expired?: boolean;
};

const ymd = (d: string | Date | null | undefined) => (d ? new Date(d).toISOString().slice(0, 10) : "");
const pretty = (d: string | Date) => formatDateKey(new Date(d).toISOString().slice(0, 10));

export function InventoryClient({ initialItems }: { initialItems: Item[] }) {
  const router = useRouter();
  const [form, setForm] = useState({ sku: "", name: "", unit: "unit", qty: "0", reorder: "0", expiry: "" });
  const [pending, setPending] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"all" | "low" | "expiring">("all");

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function upsert(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/clinics/me/inventory", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          sku: form.sku,
          name: form.name,
          unit: form.unit || "unit",
          quantityOnHand: Number(form.qty) || 0,
          reorderLevel: Number(form.reorder) || 0,
          expiryDate: form.expiry || null,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message ?? "Save failed");
      setForm({ sku: "", name: "", unit: "unit", qty: "0", reorder: "0", expiry: "" });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setPending(false);
    }
  }

  async function adjust(id: string, delta: number) {
    setBusy(id);
    setError(null);
    const res = await fetch(`/api/v1/clinics/me/inventory/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ delta }),
    }).catch(() => null);
    if (!res?.ok) setError("Could not update stock.");
    setBusy(null);
    router.refresh();
  }

  function edit(item: Item) {
    setForm({
      sku: item.sku,
      name: item.name,
      unit: item.unit,
      qty: String(item.quantityOnHand),
      reorder: String(item.reorderLevel),
      expiry: ymd(item.expiryDate),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const low = initialItems.filter((i) => i.lowStock).length;
  const expiring = initialItems.filter((i) => i.expiringSoon || i.expired).length;
  const shown = initialItems.filter((i) => (view === "low" ? i.lowStock : view === "expiring" ? i.expiringSoon || i.expired : true));

  return (
    <div className="flex flex-col gap-5">
      <form className="grid gap-3 sm:grid-cols-6" onSubmit={(e) => void upsert(e)}>
        <h2 className="font-heading text-base font-medium sm:col-span-6">Add or update an item</h2>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground sm:col-span-2">
          Name
          <input required className="uv-input h-9" value={form.name} onChange={set("name")} placeholder="Paracetamol 500mg" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          SKU / code
          <input required className="uv-input h-9" value={form.sku} onChange={set("sku")} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Unit
          <input className="uv-input h-9" value={form.unit} onChange={set("unit")} placeholder="strip" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          In stock
          <input type="number" min={0} className="uv-input h-9" value={form.qty} onChange={set("qty")} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Reorder at
          <input type="number" min={0} className="uv-input h-9" value={form.reorder} onChange={set("reorder")} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground sm:col-span-2">
          Expiry date (optional)
          <DateField value={form.expiry} onChange={(key) => setForm((f) => ({ ...f, expiry: key }))} />
        </label>
        <div className="flex items-end sm:col-span-4">
          <button type="submit" className="uv-btn-primary h-9 gap-1.5 px-4 text-sm disabled:opacity-50" disabled={pending}>
            <PackagePlus className="size-4" aria-hidden />
            {pending ? "Saving…" : "Save item"}
          </button>
        </div>
      </form>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-1.5">
        {([
          ["all", `All · ${initialItems.length}`],
          ["low", `Low stock · ${low}`],
          ["expiring", `Expiring · ${expiring}`],
        ] as const).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setView(k)}
            aria-pressed={view === k}
            className={`h-8 rounded-full border px-3 text-xs font-medium ${
              view === k ? "border-brand bg-brand-soft text-brand" : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">{initialItems.length ? "Nothing in this view." : "No inventory items yet."}</p>
      ) : (
        <DataList
          listId="clinic-inventory"
          label="Stock"
          columns={COLUMNS}
          cardsClassName="divide-y divide-border rounded-xl border border-border"
          rows={shown.map((item) => ({
            id: item.id,
            cells: {
              name: {
                v: item.name,
                node: (
                  <button type="button" onClick={() => edit(item)} className="text-left font-medium hover:text-brand">
                    {item.name}
                  </button>
                ),
              },
              sku: { v: item.sku },
              qty: { v: item.quantityOnHand },
              unit: { v: item.unit },
              reorder: { v: item.reorderLevel },
              expiry: { v: item.expiryDate ? pretty(item.expiryDate) : null, sort: ymd(item.expiryDate) || null },
              status: {
                v:
                  [item.lowStock ? "Low" : null, item.expired ? "Expired" : item.expiringSoon ? "Expires soon" : null]
                    .filter(Boolean)
                    .join(", ") || null,
              },
            },
            card: (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 text-sm">
                <button type="button" onClick={() => edit(item)} className="flex min-w-0 flex-1 flex-col text-left">
                  <span className="truncate font-medium hover:text-brand">{item.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {item.sku} · reorder at {item.reorderLevel}
                    {item.expiryDate ? ` · expires ${pretty(item.expiryDate)}` : ""}
                  </span>
                </button>
                {item.lowStock ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2 py-0.5 text-[11px] text-warning dark:bg-amber-500/10 dark:text-amber-300">
                    <AlertTriangle className="size-3" aria-hidden /> Low
                  </span>
                ) : null}
                {item.expired ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2 py-0.5 text-[11px] text-warning dark:bg-amber-500/10 dark:text-amber-300">
                    <CalendarClock className="size-3" aria-hidden /> Expired
                  </span>
                ) : item.expiringSoon ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] text-brand">
                    <CalendarClock className="size-3" aria-hidden /> Expires soon
                  </span>
                ) : null}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Use one ${item.name}`}
                    disabled={busy === item.id || item.quantityOnHand <= 0}
                    onClick={() => void adjust(item.id, -1)}
                    className="grid size-8 place-items-center rounded-lg border border-border hover:bg-muted disabled:opacity-40"
                  >
                    <Minus className="size-3.5" aria-hidden />
                  </button>
                  <span className="w-16 text-center tabular-nums">
                    {item.quantityOnHand} <span className="text-xs text-muted-foreground">{item.unit}</span>
                  </span>
                  <button
                    type="button"
                    aria-label={`Add one ${item.name}`}
                    disabled={busy === item.id}
                    onClick={() => void adjust(item.id, 1)}
                    className="grid size-8 place-items-center rounded-lg border border-border hover:bg-muted disabled:opacity-40"
                  >
                    <Plus className="size-3.5" aria-hidden />
                  </button>
                </div>
              </div>
            ),
          }))}
        />
      )}
    </div>
  );
}
