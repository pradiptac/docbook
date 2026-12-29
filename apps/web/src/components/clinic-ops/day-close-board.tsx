"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Banknote,
  CreditCard,
  Globe,
  Lock,
  LockOpen,
  Plus,
  Smartphone,
  Trash2,
} from "lucide-react";
import type { cashDay } from "@docbook/business-logic";
import { formatDateTime, formatIstTime } from "@/lib/format-ist";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const VISIT_COLUMNS: DataListColumn[] = [
  { id: "time", header: "Time" },
  { id: "token", header: "Token", align: "right" },
  { id: "patient", header: "Patient" },
  { id: "doctor", header: "Doctor" },
  { id: "status", header: "Status" },
  { id: "fee", header: "Fee (₹)", align: "right" },
  { id: "paid", header: "Payment" },
  { id: "desk", header: "Paid at desk (₹)", align: "right" },
  { id: "actions", header: "Record payment", actions: true },
];

const ENTRY_COLUMNS: DataListColumn[] = [
  { id: "who", header: "Who paid" },
  { id: "amount", header: "Amount (₹)", align: "right" },
  { id: "method", header: "Method" },
  { id: "by", header: "Recorded by" },
  { id: "time", header: "Time" },
  { id: "state", header: "Status" },
  { id: "actions", header: "Remove", actions: true },
];

type Day = Awaited<ReturnType<typeof cashDay>>;
const rs = (p: number) =>
  `₹${(p / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const METHOD = {
  CASH: { label: "Cash", Icon: Banknote },
  UPI: { label: "UPI", Icon: Smartphone },
  CARD: { label: "Card", Icon: CreditCard },
} as const;
type Method = keyof typeof METHOD;

async function send(url: string, method: string, body?: unknown) {
  const r = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => null);
  const j = await r?.json().catch(() => null);
  return r?.ok ? null : (j?.message ?? "Could not save.");
}

function RecordRow({
  visitId,
  defaultPaise,
  onDone,
}: {
  visitId: string | null;
  defaultPaise: number | null;
  onDone: (err: string | null) => void;
}) {
  const [amount, setAmount] = useState(
    defaultPaise ? String(defaultPaise / 100) : "",
  );
  const [method, setMethod] = useState<Method>("CASH");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const n = Number(amount);
  return (
    <div className="flex flex-wrap items-end gap-2">
      {visitId ? null : (
        <label className="flex min-w-40 flex-1 flex-col gap-1 text-xs font-medium text-muted-foreground">
          Who paid
          <input
            className="uv-input h-9 text-sm text-foreground"
            maxLength={80}
            placeholder="e.g. Walk-in dressing"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </label>
      )}
      <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
        Amount (₹)
        <input
          className="uv-input h-9 w-24 text-sm tabular-nums text-foreground"
          inputMode="numeric"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
        />
      </label>
      <div className="flex gap-1" role="radiogroup" aria-label="Paid by">
        {(Object.keys(METHOD) as Method[]).map((m) => {
          const M = METHOD[m];
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={method === m}
              onClick={() => setMethod(m)}
              className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${method === m ? "border-brand bg-brand-soft text-brand" : "border-border text-muted-foreground"}`}
            >
              <M.Icon className="size-3.5" aria-hidden />
              {M.label}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        className="uv-btn-primary h-9 px-3 text-sm"
        disabled={busy || !(n >= 1) || (!visitId && !label.trim())}
        onClick={async () => {
          setBusy(true);
          const err = await send("/api/v1/clinics/me/desk-payments", "POST", {
            appointmentId: visitId,
            label: visitId ? null : label,
            amountPaise: Math.round(n * 100),
            method,
          });
          setBusy(false);
          onDone(err);
        }}
      >
        Save
      </button>
    </div>
  );
}

/** The day's takings: visits with what's paid, desk entries, and the close. */
export function DayCloseBoard({ day }: { day: Day }) {
  const router = useRouter();
  const [confirm, dialog] = useConfirm();
  const [open, setOpen] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const done = (e: string | null) => {
    setErr(e);
    if (!e) {
      setOpen(null);
      router.refresh();
    }
  };
  const t = day.totals;
  const countedPaise =
    counted === "" ? null : Math.round(Number(counted) * 100);
  const diff = countedPaise == null ? null : countedPaise - t.cashPaise;
  const tiles = [
    {
      label: "Cash at desk",
      value: t.cashPaise,
      Icon: Banknote,
      cls: "bg-hue-mint-soft text-hue-mint",
    },
    {
      label: "UPI at desk",
      value: t.upiPaise,
      Icon: Smartphone,
      cls: "bg-hue-sky-soft text-hue-sky",
    },
    {
      label: "Card at desk",
      value: t.cardPaise,
      Icon: CreditCard,
      cls: "bg-hue-lavender-soft text-hue-lavender",
    },
    {
      label: "Paid online",
      value: t.onlinePaise,
      Icon: Globe,
      cls: "bg-hue-peach-soft text-hue-peach",
    },
  ];
  const unpaid = day.visits.filter(
    (v) =>
      v.status === "COMPLETED" &&
      !v.paidOnline &&
      !v.paidDeskPaise &&
      (v.feePaise ?? 0) > 0,
  ).length;

  const recordButton = (v: Day["visits"][number]) => (
    day.canRecord && !v.paidOnline ? (
      <button
        type="button"
        className="uv-btn-ghost inline-flex h-8 items-center gap-1 px-2.5 text-xs"
        onClick={() => setOpen(open === v.id ? null : v.id)}
      >
        <Plus className="size-3.5" aria-hidden />
        Record payment
      </button>
    ) : null
  );
  const removeButton = (e: Day["entries"][number], who: string) => (
    day.canRecord && !e.voided ? (
      <button
        type="button"
        className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        aria-label={`Remove ${rs(e.amountPaise)} from ${who}`}
        onClick={async () => {
          if (
            !(await confirm({
              title: "Remove this entry?",
              description: "It stays on record as removed.",
              confirmLabel: "Remove",
              destructive: true,
            }))
          )
            return;
          done(
            await send(
              `/api/v1/clinics/me/desk-payments/${e.id}`,
              "DELETE",
            ),
          );
        }}
      >
        <Trash2 className="size-4" aria-hidden />
      </button>
    ) : null
  );

  return (
    <div className="flex flex-col gap-4">
      {dialog}
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {tiles.map((x) => (
          <div key={x.label} className="uv-panel flex items-center gap-3 p-3">
            <span
              className={`grid size-9 shrink-0 place-items-center rounded-xl ${x.cls}`}
            >
              <x.Icon className="size-4" aria-hidden />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-lg font-semibold tabular-nums">
                {rs(x.value)}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {x.label}
              </span>
            </span>
          </div>
        ))}
      </div>
      {err ? (
        <p role="alert" className="text-sm text-destructive">
          {err}
        </p>
      ) : null}

      {day.close ? (
        <div className="uv-panel flex flex-wrap items-center gap-3 border-hue-mint/40 p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-mint-soft text-hue-mint">
            <Lock className="size-5" aria-hidden />
          </span>
          <div className="flex min-w-48 flex-1 flex-col">
            <span className="text-sm font-semibold">
              Day closed by {day.close.by}
            </span>
            <span className="text-xs text-muted-foreground">
              {formatDateTime(day.close.closedAt)} · counted{" "}
              {rs(day.close.countedCashPaise)} ·{" "}
              {day.close.differencePaise === 0
                ? "matches the desk"
                : `${day.close.differencePaise > 0 ? "over" : "short"} by ${rs(Math.abs(day.close.differencePaise))}`}
              {day.close.note ? ` · “${day.close.note}”` : ""}
            </span>
          </div>
          {day.canReopen ? (
            <button
              type="button"
              className="uv-btn-ghost inline-flex h-9 items-center gap-1.5 px-3 text-sm"
              onClick={async () => {
                if (
                  !(await confirm({
                    title: "Reopen this day?",
                    description:
                      "Desk entries can be changed again until it is closed.",
                    confirmLabel: "Reopen",
                  }))
                )
                  return;
                done(
                  await send("/api/v1/clinics/me/day-close/reopen", "POST", {
                    date: day.date,
                  }),
                );
              }}
            >
              <LockOpen className="size-4" aria-hidden />
              Reopen
            </button>
          ) : null}
        </div>
      ) : null}

      <section className="flex flex-col gap-2" aria-labelledby="visits-h">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="visits-h" className="mr-auto text-sm font-semibold">
            Visits ({day.visits.length})
          </h2>
          {unpaid ? (
            <span className="rounded-full bg-hue-amber-soft px-2 py-0.5 text-xs font-medium text-hue-amber">
              {unpaid} seen but not marked paid
            </span>
          ) : null}
        </div>
        {day.visits.length ? (
          <DataList
            listId="clinic-day-visits"
            label="Visits"
            columns={VISIT_COLUMNS}
            cardsClassName="flex flex-col gap-2"
            rows={day.visits.map((v) => ({
              id: v.id,
              cells: {
                time: { v: formatIstTime(v.time), sort: v.time },
                token: { v: v.token },
                patient: { v: v.patient },
                doctor: { v: v.doctor },
                status: { v: v.status.replace(/_/g, " ").toLowerCase() },
                fee: { v: v.feePaise ? v.feePaise / 100 : null, node: v.feePaise ? rs(v.feePaise) : undefined },
                paid: { v: v.paidOnline ? "Paid online" : v.paidDeskPaise ? "Paid at desk" : "Not marked paid" },
                desk: { v: v.paidDeskPaise ? v.paidDeskPaise / 100 : null, node: v.paidDeskPaise ? rs(v.paidDeskPaise) : undefined },
                actions: { v: null, node: recordButton(v) },
              },
              detail: open === v.id ? <RecordRow visitId={v.id} defaultPaise={v.feePaise} onDone={done} /> : undefined,
              card: (
                <div className="uv-panel flex flex-col gap-2 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="w-14 text-xs tabular-nums text-muted-foreground">{formatIstTime(v.time)}</span>
                    <span className="flex min-w-40 flex-1 flex-col">
                      <span className="text-sm font-medium">
                        {v.token ? `#${v.token} · ` : ""}
                        {v.patient}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {v.doctor} · {v.status.replace(/_/g, " ").toLowerCase()}
                        {v.feePaise ? ` · fee ${rs(v.feePaise)}` : ""}
                      </span>
                    </span>
                    {v.paidOnline ? (
                      <span className="rounded-full bg-hue-peach-soft px-2 py-0.5 text-xs font-medium text-hue-peach">Paid online</span>
                    ) : null}
                    {v.paidDeskPaise ? (
                      <span className="rounded-full bg-hue-mint-soft px-2 py-0.5 text-xs font-medium text-hue-mint">
                        {rs(v.paidDeskPaise)} at desk
                      </span>
                    ) : null}
                    {recordButton(v)}
                  </div>
                  {open === v.id ? <RecordRow visitId={v.id} defaultPaise={v.feePaise} onDone={done} /> : null}
                </div>
              ),
            }))}
          />
        ) : (
          <p className="uv-panel p-4 text-sm text-muted-foreground">
            No visits on this day.
          </p>
        )}
        {day.canRecord ? (
          open === "other" ? (
            <div className="uv-panel p-3">
              <RecordRow visitId={null} defaultPaise={null} onDone={done} />
            </div>
          ) : (
            <button
              type="button"
              className="uv-btn-ghost inline-flex h-9 w-fit items-center gap-1.5 px-3 text-sm"
              onClick={() => setOpen("other")}
            >
              <Plus className="size-4" aria-hidden />
              Other payment (no booking)
            </button>
          )
        ) : null}
      </section>

      {day.entries.length ? (
        <section className="flex flex-col gap-2" aria-labelledby="entries-h">
          <h2 id="entries-h" className="text-sm font-semibold">
            Desk entries
          </h2>
          <DataList
            listId="clinic-desk-entries"
            label="Desk entries"
            columns={ENTRY_COLUMNS}
            cardsClassName="flex flex-col divide-y divide-border"
            rows={day.entries.map((e) => {
              const M = METHOD[e.method as Method];
              const who = e.label ?? day.visits.find((v) => v.id === e.appointmentId)?.patient ?? "Visit";
              return {
                id: e.id,
                cells: {
                  who: { v: who },
                  amount: {
                    v: e.amountPaise / 100,
                    node: <span className={e.voided ? "line-through" : "font-medium"}>{rs(e.amountPaise)}</span>,
                  },
                  method: { v: M.label },
                  by: { v: e.by },
                  time: { v: formatIstTime(e.at), sort: e.at },
                  state: { v: e.voided ? "Removed" : "Recorded" },
                  actions: { v: null, node: removeButton(e, who) },
                },
                card: (
                  <div className={`flex items-center gap-3 px-3 py-2 text-sm ${e.voided ? "opacity-50" : ""}`}>
                    <M.Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0 flex-1 truncate">
                      {who} ·{" "}
                      <span className="text-muted-foreground">
                        {e.by}, {formatIstTime(e.at)}
                      </span>
                    </span>
                    <span className={`tabular-nums ${e.voided ? "line-through" : "font-medium"}`}>{rs(e.amountPaise)}</span>
                    {removeButton(e, who)}
                  </div>
                ),
              };
            })}
            className="uv-panel p-3"
          />
        </section>
      ) : null}

      {day.canClose ? (
        <section
          className="uv-panel flex flex-col gap-3 p-4"
          aria-labelledby="close-h"
        >
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-amber-soft text-hue-amber">
              <Lock className="size-4" aria-hidden />
            </span>
            <div className="flex flex-col">
              <h2 id="close-h" className="text-sm font-semibold">
                Close the day
              </h2>
              <p className="text-xs text-muted-foreground">
                Count the cash in the drawer. The desk recorded{" "}
                {rs(t.cashPaise)} in cash.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Cash counted (₹)
              <input
                className="uv-input h-10 w-32 tabular-nums text-foreground"
                inputMode="numeric"
                value={counted}
                onChange={(e) =>
                  setCounted(e.target.value.replace(/[^\d.]/g, ""))
                }
              />
            </label>
            <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs font-medium text-muted-foreground">
              Note {diff ? "(needed: the count doesn't match)" : "(optional)"}
              <input
                className="uv-input h-10 text-sm text-foreground"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="uv-btn-primary h-10 px-4"
              disabled={
                busy ||
                countedPaise == null ||
                Number.isNaN(countedPaise) ||
                (diff !== 0 && !note.trim())
              }
              onClick={async () => {
                setBusy(true);
                const e = await send("/api/v1/clinics/me/day-close", "POST", {
                  date: day.date,
                  countedCashPaise: countedPaise,
                  note,
                });
                setBusy(false);
                done(e);
              }}
            >
              Close day
            </button>
          </div>
          {diff != null && !Number.isNaN(diff) ? (
            <p
              className={`text-sm font-medium ${diff === 0 ? "text-hue-mint" : "text-hue-rose"}`}
            >
              {diff === 0
                ? "Matches the desk"
                : `${diff > 0 ? "Over" : "Short"} by ${rs(Math.abs(diff))}`}
            </p>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
