"use client";

import { useMemo, useState } from "react";
import type { listLabBookingsAdmin, listLabsAdmin } from "@docbook/business-logic";
import { rupees } from "@/components/offers/money";

type Labs = Awaited<ReturnType<typeof listLabsAdmin>>;
type Orders = Awaited<ReturnType<typeof listLabBookingsAdmin>>;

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
  const [q, setQ] = useState("");
  const [onlyLabs, setOnlyLabs] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  const shown = useMemo(
    () => labs.filter((l) => (!onlyLabs || l.isLab) && (!q.trim() || `${l.name} ${l.city ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()))),
    [labs, q, onlyLabs],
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
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clinics" aria-label="Search clinics" className="uv-input h-9 w-56 text-sm" />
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
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Clinic</th>
                <th className="px-3 py-2 font-medium">City</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 text-right font-medium">Active tests</th>
                <th className="px-3 py-2 text-right font-medium">Home areas</th>
                <th className="px-3 py-2 text-right font-medium">Orders</th>
                <th className="px-3 py-2 font-medium">Partner lab</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((l) => (
                <tr key={l.id} className="border-t border-border/70">
                  <td className="px-3 py-2 font-medium">{l.name}</td>
                  <td className="px-3 py-2 text-muted-foreground">{l.city ?? "—"}</td>
                  <td className="px-3 py-2 text-muted-foreground">{l.verificationStatus.toLowerCase()}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{l.activeTests}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{l.homeAreas}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{l.bookings}</td>
                  <td className="px-3 py-2">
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
                  </td>
                </tr>
              ))}
              {shown.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">
                    No clinics match.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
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
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Placed</th>
                <th className="px-3 py-2 font-medium">Lab</th>
                <th className="px-3 py-2 font-medium">Patient</th>
                <th className="px-3 py-2 font-medium">Tests</th>
                <th className="px-3 py-2 font-medium">How</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {orders.results.map((o) => (
                <tr key={o.id} className="border-t border-border/70">
                  <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">{new Date(o.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}</td>
                  <td className="px-3 py-2">{o.lab}</td>
                  <td className="px-3 py-2">{o.patient}</td>
                  <td className="px-3 py-2 text-muted-foreground">{o.tests.join(", ")}</td>
                  <td className="px-3 py-2 text-muted-foreground">{o.mode === "HOME" ? "Home" : "Lab visit"}</td>
                  <td className="px-3 py-2">{STATUS_LABEL[o.status] ?? o.status}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {rupees(o.totalPaise)}
                    {o.couponCode ? <span className="block text-xs text-muted-foreground">{o.couponCode}</span> : null}
                  </td>
                </tr>
              ))}
              {orders.results.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">
                    No orders yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
