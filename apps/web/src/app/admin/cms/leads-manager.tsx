"use client";

import { useState } from "react";
import { Download, Inbox, Loader2, Mail, MapPin, Phone } from "lucide-react";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format-ist";

export type LeadRow = {
  id: string;
  pageSlug: string;
  audience: string;
  name: string;
  phone: string;
  email: string | null;
  city: string | null;
  message: string | null;
  status: string;
  createdAt: string;
};

const STATUSES = [
  { value: "new", label: "New", cls: "bg-sky-50 text-sky-900 ring-sky-200" },
  { value: "contacted", label: "Contacted", cls: "bg-warning-soft text-foreground ring-amber-200" },
  { value: "closed", label: "Closed", cls: "bg-emerald-50 text-emerald-900 ring-emerald-200" },
] as const;

const COLUMNS: DataListColumn[] = [
  { id: "date", header: "Received" },
  { id: "name", header: "Name" },
  { id: "phone", header: "Phone" },
  { id: "email", header: "Email" },
  { id: "city", header: "City" },
  { id: "audience", header: "From" },
  { id: "page", header: "Page" },
  { id: "message", header: "Message" },
  { id: "status", header: "Status" },
  { id: "actions", header: "Actions", actions: true },
];

function fmt(iso: string) {
  return formatDateTime(iso);
}

/** Enquiries from page-builder lead forms: change status with a dropdown and save. */
export function LeadsManager({ initial, filter }: { initial: LeadRow[]; filter: string | null }) {
  const [rows, setRows] = useState(initial);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(id: string) {
    const status = draft[id];
    if (!status) return;
    setBusy(id);
    setError(null);
    const res = await fetch(`/api/v1/admin/cms/leads/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status }),
    }).catch(() => null);
    setBusy(null);
    if (!res?.ok) return setError("Could not update the enquiry.");
    setRows((list) => list.map((r) => (r.id === id ? { ...r, status } : r)));
    setDraft((d) => {
      const next = { ...d };
      delete next[id];
      return next;
    });
  }

  const counts = Object.fromEntries(STATUSES.map((s) => [s.value, rows.filter((r) => r.status === s.value).length]));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {[{ value: null as string | null, label: "All" }, ...STATUSES].map((s) => (
          <a
            key={s.value ?? "all"}
            href={`/admin/cms?category=leads${s.value ? `&status=${s.value}` : ""}`}
            className={cn(
              "rounded-full px-3 py-1.5 text-sm ring-1 transition",
              filter === s.value ? "bg-primary text-primary-foreground ring-primary" : "bg-card text-muted-foreground ring-border hover:bg-foreground/[.04]",
            )}
          >
            {s.label}
            {s.value && !filter ? <span className="ml-1.5 text-xs opacity-70">{counts[s.value]}</span> : null}
          </a>
        ))}
        <a
          href={`/api/v1/admin/cms/leads?format=csv${filter ? `&status=${filter}` : ""}`}
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-sm font-medium hover:bg-foreground/[.04]"
        >
          <Download className="size-4" aria-hidden /> Download CSV
        </a>
      </div>
      {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
      <DataList
        listId="admin-cms-leads"
        label="Enquiries"
        columns={COLUMNS}
        rows={rows.map((r) => {
          const st = STATUSES.find((s) => s.value === r.status) ?? STATUSES[0];
          const value = draft[r.id] ?? r.status;
          const controls = (
            <div className="flex items-start gap-2">
              <select
                aria-label={`Status for ${r.name}`}
                value={value}
                onChange={(e) => setDraft((d) => ({ ...d, [r.id]: e.target.value }))}
                className="h-9 rounded-lg border border-border bg-card px-3 text-sm outline-none focus:border-brand focus:ring-3 focus:ring-brand/15"
              >
                {STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={value === r.status || busy === r.id}
                onClick={() => void save(r.id)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-40"
              >
                {busy === r.id ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                Save
              </button>
            </div>
          );
          return {
            id: r.id,
            cells: {
              date: { v: fmt(r.createdAt), sort: r.createdAt, node: <span className="whitespace-nowrap">{fmt(r.createdAt)}</span> },
              name: { v: r.name, node: <span className="font-medium">{r.name}</span> },
              phone: {
                v: r.phone,
                node: (
                  <a href={`tel:${r.phone}`} className="hover:text-brand">
                    {r.phone}
                  </a>
                ),
              },
              email: {
                v: r.email,
                node: r.email ? (
                  <a href={`mailto:${r.email}`} className="hover:text-brand">
                    {r.email}
                  </a>
                ) : null,
              },
              city: { v: r.city },
              audience: { v: r.audience, node: <span className="capitalize">{r.audience}</span> },
              page: { v: `/${r.pageSlug === "frontpage" ? "" : r.pageSlug}` },
              message: { v: r.message, node: r.message ? <span className="line-clamp-3 min-w-56 whitespace-pre-line">{r.message}</span> : null },
              status: { v: st.label, node: <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium ring-1", st.cls)}>{st.label}</span> },
              actions: { v: null, node: controls },
            },
            card: (
              <div className="grid gap-3 rounded-2xl border border-border bg-card p-4 md:grid-cols-[1fr_auto]">
                <div className="flex min-w-0 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-base font-semibold">{r.name}</p>
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium ring-1", st.cls)}>{st.label}</span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] capitalize text-muted-foreground">{r.audience}</span>
                    <span className="text-xs text-muted-foreground">{fmt(r.createdAt)} · from /{r.pageSlug === "frontpage" ? "" : r.pageSlug}</span>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <a href={`tel:${r.phone}`} className="inline-flex items-center gap-1.5 hover:text-brand">
                      <Phone className="size-3.5" aria-hidden /> {r.phone}
                    </a>
                    {r.email ? (
                      <a href={`mailto:${r.email}`} className="inline-flex items-center gap-1.5 hover:text-brand">
                        <Mail className="size-3.5" aria-hidden /> {r.email}
                      </a>
                    ) : null}
                    {r.city ? (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="size-3.5" aria-hidden /> {r.city}
                      </span>
                    ) : null}
                  </div>
                  {r.message ? <p className="whitespace-pre-line rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">{r.message}</p> : null}
                </div>
                {controls}
              </div>
            ),
          };
        })}
        empty={
            <div className="flex items-center gap-3 rounded-2xl border border-dashed border-border bg-card p-5">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-hue-lavender-soft text-hue-lavender">
                <Inbox className="size-5" aria-hidden />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="font-medium">No enquiries yet</p>
                <p className="text-sm text-muted-foreground">Add a “Contact / lead form” section to a landing page. Call-back requests from visitors show up here.</p>
              </div>
            </div>
        }
      />
    </div>
  );
}
