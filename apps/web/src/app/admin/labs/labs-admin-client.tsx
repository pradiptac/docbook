"use client";

import { useMemo, useState } from "react";
import type { listLabBookingsAdmin, listLabsAdmin } from "@docbook/business-logic";
import { rupees } from "@/components/offers/money";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { formatDateTime } from "@/lib/format-ist";

type Labs = Awaited<ReturnType<typeof listLabsAdmin>>;
type Orders = Awaited<ReturnType<typeof listLabBookingsAdmin>>;

const CLINIC_COLUMNS: DataListColumn[] = [
  { id: "name", header: "Clinic" },
  { id: "city", header: "City" },
  { id: "status", header: "Status" },
  { id: "tests", header: "Active tests", align: "right" },
  { id: "areas", header: "Home areas", align: "right" },
  { id: "orders", header: "Orders", align: "right" },
  { id: "lab", header: "Partner lab" },
];

const ORDER_COLUMNS: DataListColumn[] = [
  { id: "placed", header: "Placed" },
  { id: "lab", header: "Lab" },
  { id: "patient", header: "Patient" },
  { id: "tests", header: "Tests" },
  { id: "how", header: "How" },
  { id: "status", header: "Status" },
  { id: "coupon", header: "Coupon" },
  { id: "total", header: "Total (₹)", align: "right" },
];

const STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Awaiting payment",
  BOOKED: "Booked",
  SAMPLE_COLLECTED: "Sample collected",
  PROCESSING: "Processing",
  REPORT_READY: "Report ready",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export function LabsAdminClient({ labs: initialLabs, orders: initialOrders }: { labs: Labs; orders: Orders }) {
  const [labs, setLabs] = useState(initialLabs);
  const [orders, setOrders] = useState(initialOrders);
  const [onlyLabs, setOnlyLabs] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  const shown = useMemo(
    () => labs.filter((l) => !onlyLabs || l.isLab),
    [labs, onlyLabs],
  );

  async function toggle(id: string, isLab: boolean) {
    setBusy(id);
    setError(null);
    const res = await fetch(`/api/v1/admin/labs/${encodeURIComponent(id)}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isLab }),
    }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as { message?: string } | null;
    setBusy(null);
    if (!res?.ok) return setError(body?.message ?? "Could not update the clinic.");
    setLabs((ls) => ls.map((l) => (l.id === id ? { ...l, isLab } : l)));
  }

  async function filterOrders(s: string) {
    setStatus(s);
    const res = await fetch(`/api/v1/admin/lab-bookings${s ? `?status=${s}` : ""}`, { cache: "no-store" }).catch(() => null);
    if (res?.ok) setOrders((await res.json()) as Orders);
  }

  return (
    <div className="mt-6 flex flex-col gap-8">
      <section className="flex flex-col gap-3" aria-labelledby="labs">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="labs" className="font-heading text-xl font-medium">
            Clinics
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={onlyLabs} onChange={(e) => setOnlyLabs(e.target.checked)} className="size-4 accent-brand" />
              Partner labs only
            </label>
          </div>
        </div>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <DataList
          listId="admin-labs"
          label="Clinics"
          columns={CLINIC_COLUMNS}
          rows={shown.map((l) => ({
            id: l.id,
            cells: {
              name: { v: l.name, node: <span className="font-medium">{l.name}</span> },
              city: { v: l.city },
              status: { v: l.verificationStatus.toLowerCase() },
              tests: { v: l.activeTests },
              areas: { v: l.homeAreas },
              orders: { v: l.bookings },
              lab: {
                v: l.isLab ? "Yes" : "No",
                node: (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={l.isLab}
                      aria-label={`Partner lab: ${l.name}`}
                      disabled={busy === l.id}
                      onClick={() => void toggle(l.id, !l.isLab)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors disabled:opacity-60 ${l.isLab ? "bg-brand" : "bg-muted-foreground/30"}`}
                    >
                      <span className={`inline-block size-5 rounded-full bg-background shadow transition-transform ${l.isLab ? "translate-x-[22px]" : "translate-x-0.5"}`} />
                    </button>
                ),
              },
            },
          }))}
          empty={<p className="text-sm text-muted-foreground">No clinics match.</p>}
        />
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="orders">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col">
            <h2 id="orders" className="font-heading text-xl font-medium">
              Orders
            </h2>
            <p className="text-sm text-muted-foreground">Collected so far: {rupees(orders.paidPaise)}</p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            Status
            <select value={status} onChange={(e) => void filterOrders(e.target.value)} className="uv-input h-9 text-sm">
              <option value="">All ({Object.values(orders.counts).reduce((s, n) => s + n, 0)})</option>
              {Object.keys(STATUS_LABEL).map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]} ({orders.counts[s] ?? 0})
                </option>
              ))}
            </select>
          </label>
        </div>
        <DataList
          listId="admin-lab-orders"
          label="Orders"
          columns={ORDER_COLUMNS}
          rows={orders.results.map((o) => ({
            id: o.id,
            cells: {
              placed: { v: formatDateTime(o.createdAt), sort: new Date(o.createdAt).getTime() },
              lab: { v: o.lab },
              patient: { v: o.patient },
              tests: { v: o.tests.join(", ") },
              how: { v: o.mode === "HOME" ? "Home" : "Lab visit" },
              status: { v: STATUS_LABEL[o.status] ?? o.status },
              coupon: { v: o.couponCode },
              total: { v: o.totalPaise / 100, node: rupees(o.totalPaise) },
            },
          }))}
          empty={<p className="text-sm text-muted-foreground">No orders yet.</p>}
        />
      </section>
    </div>
  );
}
