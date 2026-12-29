"use client";

import { useEffect, useState } from "react";
import {
  Archive,
  CalendarClock,
  Pill,
  Plus,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import { DataList } from "@/components/ui/data-list/data-list";
import { formatDateKey } from "@/lib/format-ist";

/** Plan E3: medicines the household keeps at home, with expiry dates. */

type Status = "expired" | "soon" | "ok" | "unknown";
type Item = {
  id: string;
  name: string;
  strength: string | null;
  form: string | null;
  quantity: string | null;
  note: string | null;
  usableUntil: string | null;
  status: Status;
  daysLeft: number | null;
};
type Data = {
  items: Item[];
  counts: { total: number; expired: number; soon: number };
  forms: string[];
};

const LOOK: Record<
  Status,
  { tile: string; pill: string; label: (i: Item) => string }
> = {
  expired: {
    tile: "bg-hue-rose-soft text-hue-rose",
    pill: "bg-hue-rose-soft text-hue-rose",
    label: (i) => `Expired ${formatDateKey(i.usableUntil!)}`,
  },
  soon: {
    tile: "bg-hue-amber-soft text-hue-amber",
    pill: "bg-hue-amber-soft text-hue-amber",
    label: (i) =>
      `Use by ${formatDateKey(i.usableUntil!)} · ${i.daysLeft} ${i.daysLeft === 1 ? "day" : "days"} left`,
  },
  ok: {
    tile: "bg-hue-teal-soft text-hue-teal",
    pill: "bg-hue-mint-soft text-hue-mint",
    label: (i) => `Use by ${formatDateKey(i.usableUntil!)}`,
  },
  unknown: {
    tile: "bg-hue-sky-soft text-hue-sky",
    pill: "bg-muted text-muted-foreground",
    label: () => "No expiry added",
  },
};

const EMPTY = {
  name: "",
  strength: "",
  form: "",
  quantity: "",
  expiresOn: "",
  note: "",
};

export function HomeCabinet() {
  const [data, setData] = useState<Data | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void fetch("/api/v1/me/medicine-cabinet", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (live && d) setData(d);
      })
      .catch(() => null);
    return () => {
      live = false;
    };
  }, []);

  async function call(url: string, init: RequestInit) {
    setBusy(true);
    setError(null);
    const res = await fetch(url, init).catch(() => null);
    const j = res ? await res.json().catch(() => null) : null;
    setBusy(false);
    if (!res?.ok) {
      setError(j?.message ?? "Something went wrong. Please try again.");
      return false;
    }
    setData(j as Data);
    return true;
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const ok = await call("/api/v1/me/medicine-cabinet", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: form.name,
        strength: form.strength || null,
        form: form.form || null,
        quantity: form.quantity || null,
        expiresOn: form.expiresOn || null,
        note: form.note || null,
      }),
    });
    if (ok) {
      setForm(EMPTY);
      setAdding(false);
    }
  }

  const set =
    (k: keyof typeof EMPTY) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <section
      id="cabinet"
      className="uv-panel flex scroll-mt-24 flex-col gap-3 p-4 sm:p-5"
      aria-labelledby="cabinet-h"
    >
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-peach-soft text-hue-peach">
          <Archive className="size-5" aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 id="cabinet-h" className="text-base font-semibold">
            Medicine cabinet at home
          </h2>
          <p className="text-xs text-muted-foreground">
            Keep track of what you already have. We remind you a month before
            anything expires, and point out when a new prescription asks for
            something you already have.
          </p>
        </div>
        {!adding ? (
          <button
            type="button"
            className="uv-btn-secondary h-9 px-3 text-sm max-sm:w-full"
            onClick={() => setAdding(true)}
          >
            <Plus className="size-4" aria-hidden />
            Add to cabinet
          </button>
        ) : null}
      </div>

      {data && data.counts.total ? (
        <div className="flex flex-wrap gap-1.5 text-xs font-medium">
          <span className="rounded-full bg-hue-teal-soft px-2.5 py-1 text-hue-teal">
            {data.counts.total} at home
          </span>
          {data.counts.soon ? (
            <span className="rounded-full bg-hue-amber-soft px-2.5 py-1 text-hue-amber">
              {data.counts.soon} expiring soon
            </span>
          ) : null}
          {data.counts.expired ? (
            <span className="rounded-full bg-hue-rose-soft px-2.5 py-1 text-hue-rose">
              {data.counts.expired} expired
            </span>
          ) : null}
        </div>
      ) : null}

      {adding ? (
        <form
          onSubmit={add}
          className="grid gap-2 rounded-xl border border-dashed border-border p-3 sm:grid-cols-6"
        >
          <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-3">
            Medicine name
            <input
              className="uv-input h-9 text-sm font-normal"
              value={form.name}
              onChange={set("name")}
              maxLength={80}
              required
              placeholder="e.g. Dolo 650"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-1">
            Strength
            <input
              className="uv-input h-9 text-sm font-normal"
              value={form.strength}
              onChange={set("strength")}
              maxLength={30}
              placeholder="650 mg"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-2">
            Form
            <select
              className="uv-input h-9 text-sm font-normal"
              value={form.form}
              onChange={set("form")}
            >
              <option value="">Choose…</option>
              {(data?.forms ?? []).map((f) => (
                <option key={f} value={f}>
                  {f[0]!.toUpperCase() + f.slice(1)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-2">
            Expiry (month on the strip)
            <input
              className="uv-input h-9 text-sm font-normal"
              type="month"
              value={form.expiresOn}
              onChange={set("expiresOn")}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-1">
            How many
            <input
              className="uv-input h-9 text-sm font-normal"
              value={form.quantity}
              onChange={set("quantity")}
              maxLength={30}
              placeholder="10 tablets"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-3">
            Note
            <input
              className="uv-input h-9 text-sm font-normal"
              value={form.note}
              onChange={set("note")}
              maxLength={200}
              placeholder="e.g. For fever, in the kitchen drawer"
            />
          </label>
          <div className="flex items-center gap-2 sm:col-span-6">
            <button
              type="submit"
              className="uv-btn-primary h-9 px-4 text-sm"
              disabled={busy || form.name.trim().length < 2}
            >
              {busy ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              className="uv-btn-ghost h-9 px-3 text-sm"
              onClick={() => {
                setAdding(false);
                setForm(EMPTY);
              }}
            >
              <X className="size-4" aria-hidden />
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {data === null ? (
        <div className="h-16 animate-pulse rounded-xl bg-muted" />
      ) : data.items.length ? (
        <DataList
          listId="patient-medicine-cabinet"
          label="Medicine cabinet at home"
          cardsClassName="flex flex-col gap-1.5"
          columns={[
            { id: "name", header: "Medicine" },
            { id: "strength", header: "Strength" },
            { id: "form", header: "Form" },
            { id: "quantity", header: "How many" },
            { id: "expiry", header: "Expiry" },
            { id: "status", header: "Status" },
            { id: "note", header: "Note" },
            { id: "actions", header: "Actions", actions: true },
          ]}
          rows={data.items.map((i) => {
            const look = LOOK[i.status];
            const remove = (
              <button
                type="button"
                className="uv-btn-ghost h-8 px-2 text-muted-foreground hover:text-destructive"
                disabled={busy}
                onClick={() =>
                  void call(`/api/v1/me/medicine-cabinet/${i.id}`, {
                    method: "DELETE",
                  })
                }
                aria-label={`Remove ${i.name}`}
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            );
            return {
              id: i.id,
              cells: {
                name: { v: i.name, node: <span className="font-medium">{i.name}</span> },
                strength: { v: i.strength },
                form: { v: i.form ? i.form[0]!.toUpperCase() + i.form.slice(1) : null },
                quantity: { v: i.quantity },
                expiry: { v: i.usableUntil ? formatDateKey(i.usableUntil) : null, sort: i.usableUntil },
                status: {
                  v: { expired: "Expired", soon: "Expiring soon", ok: "In date", unknown: "No expiry added" }[i.status],
                  node: <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${look.pill}`}>{look.label(i)}</span>,
                },
                note: { v: i.note },
                actions: { v: null, node: remove },
              },
              card: (
              <div
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-border bg-card px-3 py-2"
              >
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-lg ${look.tile}`}
                >
                  {i.status === "expired" ? (
                    <TriangleAlert className="size-4" aria-hidden />
                  ) : (
                    <Pill className="size-4" aria-hidden />
                  )}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium">
                    {i.name}
                    {i.strength ? (
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        {i.strength}
                      </span>
                    ) : null}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {[
                      i.form
                        ? i.form[0]!.toUpperCase() + i.form.slice(1)
                        : null,
                      i.quantity,
                      i.note,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "No details"}
                  </span>
                </span>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium max-sm:hidden ${look.pill}`}
                >
                  <CalendarClock className="size-3" aria-hidden />
                  {look.label(i)}
                </span>
                {remove}
                <span
                  className={`basis-full rounded-full px-2 py-0.5 text-[11px] font-medium sm:hidden ${look.pill}`}
                >
                  {look.label(i)}
                </span>
              </div>
              ),
            };
          })}
        />
      ) : !adding ? (
        <p className="rounded-xl bg-muted/50 px-3 py-4 text-center text-sm text-muted-foreground">
          Nothing here yet. Add the medicines you keep at home, like paracetamol
          or cough syrup.
        </p>
      ) : null}

      {data?.counts.expired ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-hue-rose-soft px-3 py-2 text-xs text-hue-rose">
          <TriangleAlert className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">
            Don&apos;t take expired medicines. Throw them away safely, then
            clear them here.
          </span>
          <button
            type="button"
            className="rounded-full bg-background/80 px-2.5 py-1 font-medium hover:bg-background"
            disabled={busy}
            onClick={() =>
              void call("/api/v1/me/medicine-cabinet/expired", {
                method: "DELETE",
              })
            }
          >
            Remove {data.counts.expired} expired
          </button>
        </div>
      ) : null}

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
