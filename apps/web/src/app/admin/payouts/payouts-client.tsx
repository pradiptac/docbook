"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, BadgeCheck, Building2, Download, FilePlus2, Loader2, Stethoscope, Wallet } from "lucide-react";
import type { SettlementPreviewRow, SettlementView } from "@docbook/business-logic";
import { Badge } from "@/components/ui/badge";
import { DateField } from "@/components/forms/date-field";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { KpiCard } from "@/components/ui/kpi-card";
import { SettlementStatusBadge, paiseToInr, periodLabel } from "@/components/payouts/settlement-status";
import { askConfirm, askText } from "@/components/ui/ask";

type PresetId = "this_week" | "last_week" | "last_month" | "custom";

const PRESETS: { id: PresetId; label: string }[] = [
  { id: "this_week", label: "This week" },
  { id: "last_week", label: "Last week" },
  { id: "last_month", label: "Last month" },
  { id: "custom", label: "Custom dates" },
];

const STATUS_FILTERS = [
  { id: "", label: "All" },
  { id: "DRAFT", label: "Draft" },
  { id: "APPROVED", label: "Approved" },
  { id: "ON_HOLD", label: "On hold" },
  { id: "PAID", label: "Paid" },
] as const;

/** Today in IST as YYYY-MM-DD. */
function istToday(): string {
  return new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
}

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

type PreviewState = { key: string; payees: SettlementPreviewRow[] | null; gstPercent: number | null; error: string | null };

async function fetchPreview(r: { from: string; to: string }): Promise<PreviewState> {
  const key = `${r.from}:${r.to}`;
  if (!r.from || !r.to || r.to < r.from) return { key, payees: null, gstPercent: null, error: "Choose an end date on or after the start date." };
  try {
    const res = await fetch(`/api/v1/admin/payouts/preview?from=${r.from}&to=${r.to}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { key, payees: null, gstPercent: null, error: data.message ?? "Could not load the preview." };
    return { key, payees: data.payees, gstPercent: data.gstPercent, error: null };
  } catch {
    return { key, payees: null, gstPercent: null, error: "Network problem. Try again." };
  }
}

/** IST calendar days for a preset; weeks start on Monday, `to` is inclusive. */
function presetRange(id: PresetId): { from: string; to: string } {
  const today = istToday();
  const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  const monday = addDays(today, -dow);
  if (id === "this_week") return { from: monday, to: today };
  if (id === "last_week") return { from: addDays(monday, -7), to: addDays(monday, -1) };
  const first = `${today.slice(0, 7)}-01`;
  const lastOfPrev = addDays(first, -1);
  return { from: `${lastOfPrev.slice(0, 7)}-01`, to: lastOfPrev };
}

const PREVIEW_COLUMNS: DataListColumn[] = [
  { id: "payee", header: "Payee" },
  { id: "account", header: "Account" },
  { id: "payments", header: "Payments", align: "right" },
  { id: "gross", header: "Gross (₹)", align: "right" },
  { id: "fee", header: "Fee (₹)", align: "right" },
  { id: "gst", header: "GST (₹)", align: "right" },
  { id: "refunds", header: "Refunds (₹)", align: "right" },
  { id: "net", header: "Net (₹)", align: "right" },
];

const PAYOUT_COLUMNS: DataListColumn[] = [
  { id: "payee", header: "Payee" },
  { id: "payments", header: "Payments", align: "right", hiddenByDefault: true },
  { id: "period", header: "Period" },
  { id: "account", header: "Account" },
  { id: "net", header: "Net (₹)", align: "right" },
  { id: "status", header: "Status" },
  { id: "reference", header: "Reference", hiddenByDefault: true },
  { id: "actions", header: "Actions", actions: true },
];

/** The account as one line of text, for search and export. */
function accountText(a: SettlementView["account"]): string {
  if (!a) return "No payout account";
  return [a.accountLast4 ? `•••• ${a.accountLast4}` : null, a.accountLast4 ? a.ifsc : null, a.upiId].filter(Boolean).join(" · ");
}

const muted = (paise: number) => <span className="text-muted-foreground">{paiseToInr(paise)}</span>;

function PayeeName({ kind, name }: { kind: string; name: string }) {
  const Icon = kind === "CLINIC" ? Building2 : Stethoscope;
  return (
    <span className="inline-flex items-center gap-2">
      <span
        className={`inline-flex size-6 shrink-0 items-center justify-center rounded-md ${
          kind === "CLINIC" ? "bg-hue-lavender-soft text-hue-lavender" : "bg-hue-teal-soft text-hue-teal"
        }`}
      >
        <Icon className="size-3.5" aria-hidden />
      </span>
      <span className="font-medium">{name}</span>
    </span>
  );
}

function AccountCell({ account }: { account: SettlementView["account"] }) {
  if (!account) {
    return (
      <Badge tone="rose">
        <AlertTriangle aria-hidden /> No payout account
      </Badge>
    );
  }
  return (
    <span className="text-xs text-muted-foreground">
      {account.accountLast4 ? `•••• ${account.accountLast4} · ${account.ifsc ?? ""}` : null}
      {account.accountLast4 && account.upiId ? <br /> : null}
      {account.upiId ?? null}
      {account.verifiedAt ? <BadgeCheck className="ml-1 inline size-3.5 text-hue-mint" aria-label="Checked" /> : null}
    </span>
  );
}

export function PayoutsClient({
  initial,
  gstPercent,
  scheduleNote,
}: {
  initial: SettlementView[];
  gstPercent: number;
  scheduleNote: string | null;
}) {
  const [preset, setPreset] = useState<PresetId>("last_week");
  const [range, setRange] = useState(() => presetRange("last_week"));
  const [previewState, setPreviewState] = useState<PreviewState | null>(null);
  const [creating, setCreating] = useState(false);
  const [rows, setRows] = useState(initial);
  const [filter, setFilter] = useState<string>("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refs, setRefs] = useState<Record<string, string>>({});

  const rangeKey = `${range.from}:${range.to}`;
  const loadingPreview = previewState?.key !== rangeKey;
  const preview = loadingPreview ? null : previewState.payees;
  const previewGst = previewState?.gstPercent ?? gstPercent;
  const previewError = loadingPreview ? null : previewState.error;

  const loadPreview = useCallback(async (r: { from: string; to: string }) => {
    setPreviewState(await fetchPreview(r));
  }, []);

  useEffect(() => {
    let live = true;
    void fetchPreview(range).then((out) => {
      if (live) setPreviewState(out);
    });
    return () => {
      live = false;
    };
  }, [range]);

  async function reloadList() {
    const res = await fetch("/api/v1/admin/payouts");
    if (res.ok) setRows((await res.json()).results);
  }

  async function createDrafts() {
    setCreating(true);
    setMsg(null);
    try {
      const res = await fetch("/api/v1/admin/payouts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(range),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ ok: false, text: data.message ?? "Could not create drafts." });
        return;
      }
      setMsg({ ok: true, text: `Created ${data.created} draft payouts covering ${data.payments} payments.` });
      await Promise.all([reloadList(), loadPreview(range)]);
    } finally {
      setCreating(false);
    }
  }

  async function act(id: string, body: { status?: string; reference?: string; note?: string } | "discard") {
    setBusyId(id);
    setMsg(null);
    try {
      const res =
        body === "discard"
          ? await fetch(`/api/v1/admin/payouts/${id}`, { method: "DELETE" })
          : await fetch(`/api/v1/admin/payouts/${id}`, {
              method: "PATCH",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(body),
            });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ ok: false, text: data.message ?? "Could not update the payout." });
        return;
      }
      await Promise.all([reloadList(), body === "discard" ? loadPreview(range) : Promise.resolve()]);
    } finally {
      setBusyId(null);
    }
  }

  async function verify(r: SettlementView) {
    setBusyId(r.id);
    try {
      const res = await fetch("/api/v1/admin/payouts/accounts/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ payeeKind: r.payeeKind, payeeId: r.payeeId }),
      });
      if (res.ok) await reloadList();
    } finally {
      setBusyId(null);
    }
  }

  const shown = useMemo(() => (filter ? rows.filter((r) => r.status === filter) : rows), [rows, filter]);
  const totals = useMemo(() => {
    const by = (s: string) => rows.filter((r) => r.status === s).reduce((a, r) => a + r.netPaise, 0);
    return { draft: by("DRAFT"), approved: by("APPROVED"), hold: by("ON_HOLD"), paid: by("PAID") };
  }, [rows]);
  const previewNet = (preview ?? []).reduce((s, p) => s + p.netPaise, 0);
  const missingAccounts = (preview ?? []).filter((p) => !p.account).length;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard tone="sky" label="Drafts" value={paiseToInr(totals.draft)} icon={<FilePlus2 className="size-4" aria-hidden />} />
        <KpiCard tone="lavender" label="Approved, to pay" value={paiseToInr(totals.approved)} icon={<BadgeCheck className="size-4" aria-hidden />} />
        <KpiCard tone="amber" label="On hold" value={paiseToInr(totals.hold)} icon={<AlertTriangle className="size-4" aria-hidden />} />
        <KpiCard tone="mint" label="Paid" value={paiseToInr(totals.paid)} icon={<Wallet className="size-4" aria-hidden />} />
      </div>

      <section className="uv-panel flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium">
            Period
            <select
              className="uv-input h-10"
              value={preset}
              onChange={(e) => {
                const id = e.target.value as PresetId;
                setPreset(id);
                if (id !== "custom") setRange(presetRange(id));
              }}
            >
              {PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            From
            <DateField
              value={range.from}
              max={range.to}
              onChange={(key) => {
                setPreset("custom");
                setRange((r) => ({ ...r, from: key }));
              }}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            To
            <DateField
              value={range.to}
              min={range.from}
              onChange={(key) => {
                setPreset("custom");
                setRange((r) => ({ ...r, to: key }));
              }}
            />
          </label>
          <button
            type="button"
            className="uv-btn-primary h-10 gap-1.5 px-4 text-sm"
            onClick={createDrafts}
            disabled={creating || !preview?.length}
          >
            {creating ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <FilePlus2 className="size-4" aria-hidden />}
            Create drafts
          </button>
          <p className="text-xs text-muted-foreground">
            GST on fee: {previewGst}%{scheduleNote ? ` · ${scheduleNote}` : ""}
          </p>
        </div>
        {msg ? (
          <p role="status" className={msg.ok ? "text-sm text-success" : "text-sm text-destructive"}>
            {msg.text}
          </p>
        ) : null}
        {previewError ? <p className="text-sm text-destructive">{previewError}</p> : null}
        {missingAccounts ? (
          <p className="flex items-center gap-2 rounded-lg bg-hue-amber-soft px-3 py-2 text-xs text-hue-amber">
            <AlertTriangle className="size-4 shrink-0" aria-hidden />
            {missingAccounts === 1 ? "One payee has" : `${missingAccounts} payees have`} no payout account yet. You can still create
            drafts; ask them to add one under Earnings or Payouts before you pay.
          </p>
        ) : null}
        {loadingPreview ? (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">Loading…</p>
        ) : (
          <DataList
            listId="admin-payout-preview"
            label="Payees for this period"
            columns={PREVIEW_COLUMNS}
            rows={(preview ?? []).map((p) => ({
              id: `${p.kind}:${p.id}`,
              keywords: p.kind === "CLINIC" ? "clinic" : "doctor",
              cells: {
                payee: { v: p.name, node: <PayeeName kind={p.kind} name={p.name} /> },
                account: { v: accountText(p.account), node: <AccountCell account={p.account} /> },
                payments: { v: p.paymentCount },
                gross: { v: p.grossPaise / 100, node: paiseToInr(p.grossPaise) },
                fee: { v: p.platformFeePaise / 100, node: muted(p.platformFeePaise) },
                gst: { v: p.gstOnFeePaise / 100, node: muted(p.gstOnFeePaise) },
                refunds: { v: p.refundsPaise / 100, node: p.refundsPaise ? muted(p.refundsPaise) : <span className="text-muted-foreground">—</span> },
                net: { v: p.netPaise / 100, node: <span className="font-medium">{paiseToInr(p.netPaise)}</span> },
              },
            }))}
            empty={
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                Nothing to pay out for this period. Payments already in a payout are not counted again.
              </p>
            }
          />
        )}
        {preview?.length ? (
          <p className="text-right text-sm text-muted-foreground">
            Total net for {preview.length} payees <span className="ml-2 font-semibold text-foreground tabular-nums">{paiseToInr(previewNet)}</span>
          </p>
        ) : null}
      </section>

      <section className="uv-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter payouts">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`h-7 rounded-full px-3 text-xs font-medium ${
                  filter === f.id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <a href="/api/v1/admin/payouts/export?status=APPROVED" className="uv-btn-secondary h-8 gap-1.5 px-3 text-xs" download>
            <Download className="size-3.5" aria-hidden /> Bank file (approved)
          </a>
        </div>
        <div className="p-4">
          <DataList
            listId="admin-payouts"
            label="Payouts"
            columns={PAYOUT_COLUMNS}
            rows={shown.map((r) => {
              const busy = busyId === r.id;
              return {
                id: r.id,
                keywords: r.payeeKind === "CLINIC" ? "clinic" : "doctor",
                cells: {
                  payee: {
                    v: r.name,
                    node: (
                      <>
                        <PayeeName kind={r.payeeKind} name={r.name} />
                        <p className="mt-0.5 text-xs text-muted-foreground">{r.paymentCount} payments</p>
                      </>
                    ),
                  },
                  payments: { v: r.paymentCount },
                  period: {
                    v: periodLabel(r.periodStart, r.periodEnd),
                    sort: r.periodStart,
                    node: <span className="whitespace-nowrap">{periodLabel(r.periodStart, r.periodEnd)}</span>,
                  },
                  account: {
                    v: accountText(r.account),
                    node: (
                      <>
                        <AccountCell account={r.account} />
                        {r.account && !r.account.verifiedAt ? (
                          <button
                            type="button"
                            className="mt-1 block text-xs text-brand underline-offset-2 hover:underline"
                            onClick={() => verify(r)}
                            disabled={busy}
                          >
                            Mark account checked
                          </button>
                        ) : null}
                      </>
                    ),
                  },
                  net: { v: r.netPaise / 100, node: <span className="font-medium">{paiseToInr(r.netPaise)}</span> },
                  status: {
                    v: STATUS_FILTERS.find((f) => f.id === r.status)?.label ?? r.status,
                    node: (
                      <>
                        <SettlementStatusBadge status={r.status} />
                        {r.reference ? <p className="mt-0.5 text-xs text-muted-foreground">Ref {r.reference}</p> : null}
                        {r.status === "ON_HOLD" && r.note ? <p className="mt-0.5 text-xs text-muted-foreground">{r.note}</p> : null}
                      </>
                    ),
                  },
                  reference: { v: r.reference },
                  actions: {
                    v: null,
                    node: (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {r.status === "DRAFT" || r.status === "ON_HOLD" ? (
                            <button type="button" className="uv-btn-secondary h-7 px-2.5 text-xs" disabled={busy} onClick={() => act(r.id, { status: "APPROVED" })}>
                              Approve
                            </button>
                          ) : null}
                          {r.status === "APPROVED" ? (
                            <>
                              <input
                                className="uv-input h-7 w-36 text-xs"
                                placeholder="Bank or UPI reference"
                                value={refs[r.id] ?? ""}
                                onChange={(e) => setRefs((m) => ({ ...m, [r.id]: e.target.value }))}
                                aria-label={`Reference for ${r.name}`}
                              />
                              <button
                                type="button"
                                className="uv-btn-primary h-7 px-2.5 text-xs"
                                disabled={busy || !(refs[r.id] ?? "").trim()}
                                onClick={() => act(r.id, { status: "PAID", reference: refs[r.id] })}
                              >
                                Mark paid
                              </button>
                            </>
                          ) : null}
                          {r.status === "DRAFT" || r.status === "APPROVED" ? (
                            <button
                              type="button"
                              className="h-7 rounded-md px-2 text-xs text-hue-amber hover:bg-hue-amber-soft"
                              disabled={busy}
                              onClick={async () => {
                                const note = await askText("Why is this payout on hold? The payee sees this note.");
                                if (note?.trim()) void act(r.id, { status: "ON_HOLD", note });
                              }}
                            >
                              Hold
                            </button>
                          ) : null}
                          {r.status === "DRAFT" || r.status === "ON_HOLD" ? (
                            <button
                              type="button"
                              className="h-7 rounded-md px-2 text-xs text-muted-foreground hover:bg-muted"
                              disabled={busy}
                              onClick={async () => {
                                if (await askConfirm("Remove this payout? Its payments go back into the next run.", { confirmLabel: "Remove", destructive: true })) void act(r.id, "discard");
                              }}
                            >
                              Remove
                            </button>
                          ) : null}
                          {busy ? <Loader2 className="size-3.5 animate-spin text-muted-foreground" aria-hidden /> : null}
                        </div>
                    ),
                  },
                },
              };
            })}
            empty={<p className="p-2 text-center text-sm text-muted-foreground">No payouts here yet.</p>}
          />
        </div>
      </section>
    </div>
  );
}
