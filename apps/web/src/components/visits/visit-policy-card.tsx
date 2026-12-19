"use client";

import { useState } from "react";
import { Banknote, CalendarClock, CheckCircle2, CreditCard, ShieldCheck, Wallet, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/engagement/notification-prefs-form";

export type VisitPolicyValue = {
  patientCanCancel: boolean;
  patientCanReschedule: boolean;
  changeCutoffHours: number;
  maxReschedules: number;
  fullRefundHours: number;
  lateRefundPercent: number;
  paymentMode: "ONLINE" | "ONLINE_OR_IN_HAND" | "IN_HAND";
  enabled?: boolean;
};

const PAY_MODES = [
  { value: "ONLINE", label: "Online only", hint: "Patients pay when they book.", icon: CreditCard },
  { value: "ONLINE_OR_IN_HAND", label: "Online or in hand", hint: "Patients choose at booking.", icon: Wallet },
  { value: "IN_HAND", label: "In hand only", hint: "Patients pay at the visit.", icon: Banknote },
] as const;

const CUTOFF = [0, 1, 2, 4, 6, 12, 24, 48];
const FULL = [0, 2, 4, 6, 12, 24, 48, 72];
const LATE = [0, 25, 50, 75, 100];
const RESCHEDULES = [0, 1, 2, 3, 5];

const hrs = (h: number) => (h === 0 ? "Up to the visit time" : h < 24 || h % 24 ? `${h} hours before` : `${h / 24} day${h === 24 ? "" : "s"} before`);

/**
 * Cancellation & reschedule policy. For a clinic, `enabled` switches between
 * "each doctor's own policy" and this clinic-wide one.
 */
export function VisitPolicyCard({
  endpoint,
  initial,
  clinic = false,
  readOnly = false,
}: {
  endpoint: string;
  initial: VisitPolicyValue;
  clinic?: boolean;
  readOnly?: boolean;
}) {
  const [p, setP] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = <K extends keyof VisitPolicyValue>(k: K, v: VisitPolicyValue[K]) => {
    setP((x) => ({ ...x, [k]: v }));
    setMsg(null);
  };
  const active = !clinic || p.enabled;

  async function save() {
    setBusy(true);
    const res = await fetch(endpoint, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(p),
    }).catch(() => null);
    const j = (await res?.json().catch(() => null)) as Record<string, unknown> | null;
    setBusy(false);
    setMsg(res?.ok ? { ok: true, text: "Saved. New rules apply to every upcoming visit." } : { ok: false, text: (j?.message as string) ?? "Could not save." });
  }

  const select = (value: number, opts: number[], label: (n: number) => string, on: (n: number) => void, disabled: boolean) => (
    <select className="uv-input h-10" value={value} disabled={disabled || readOnly} onChange={(e) => on(Number(e.target.value))}>
      {(opts.includes(value) ? opts : [...opts, value].sort((a, b) => a - b)).map((n) => (
        <option key={n} value={n}>
          {label(n)}
        </option>
      ))}
    </select>
  );

  const summary = !active
    ? "Each doctor's own payment and change rules apply to visits at your clinic."
    : [
        p.patientCanCancel || p.patientCanReschedule
          ? `Patients can ${[p.patientCanReschedule && "reschedule", p.patientCanCancel && "cancel"].filter(Boolean).join(" or ")} online until ${p.changeCutoffHours ? `${p.changeCutoffHours} h before` : "the visit time"}.`
          : "Patients must call to change a visit.",
        p.patientCanCancel
          ? p.fullRefundHours
            ? `Full refund up to ${hrs(p.fullRefundHours).replace(" before", "")} ahead, ${p.lateRefundPercent}% after.`
            : "Full refund whenever they cancel."
          : null,
        "Visits you cancel or move are always refunded in full.",
      ]
        .filter(Boolean)
        .join(" ");

  return (
    <div className="uv-panel flex flex-col gap-5 p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
          <ShieldCheck className="size-5" aria-hidden />
        </span>
        <div className="flex-1">
          <h2 className="font-heading text-lg font-semibold">Payments, cancellations & changes</h2>
          <p className="text-sm text-muted-foreground">{summary}</p>
        </div>
        {clinic ? <Switch checked={Boolean(p.enabled)} onChange={(v) => set("enabled", v)} label="Use one policy for the whole clinic" /> : null}
      </div>

      <fieldset className={`flex flex-col gap-2 ${active ? "" : "pointer-events-none opacity-50"}`} disabled={readOnly}>
        <legend className="mb-2 text-sm font-medium">How patients pay the fee</legend>
        <div className="grid gap-2 sm:grid-cols-3" role="radiogroup">
          {PAY_MODES.map((m) => {
            const on = p.paymentMode === m.value;
            return (
              <button
                key={m.value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => set("paymentMode", m.value)}
                className={cn(
                  "flex items-start gap-2.5 rounded-xl border p-3 text-left transition",
                  on ? "border-brand bg-brand-soft ring-1 ring-brand" : "hover:border-brand/50",
                )}
              >
                <m.icon className={cn("mt-0.5 size-4 shrink-0", on ? "text-brand" : "text-muted-foreground")} aria-hidden />
                <span>
                  <span className="block text-sm font-medium">{m.label}</span>
                  <span className="block text-xs text-muted-foreground">{m.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">If online payment is ever down, patients can still book and pay in hand.</p>
      </fieldset>

      <div className={`grid gap-4 sm:grid-cols-2 ${active ? "" : "pointer-events-none opacity-50"}`}>
        <div className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5">
          <span className="flex items-center gap-2 text-sm">
            <CalendarClock className="size-4 text-brand" aria-hidden /> Patients can reschedule
          </span>
          <Switch checked={p.patientCanReschedule} onChange={(v) => set("patientCanReschedule", v)} label="Patients can reschedule" />
        </div>
        <div className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5">
          <span className="flex items-center gap-2 text-sm">
            <XCircle className="size-4 text-brand" aria-hidden /> Patients can cancel
          </span>
          <Switch checked={p.patientCanCancel} onChange={(v) => set("patientCanCancel", v)} label="Patients can cancel" />
        </div>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Online changes close</span>
          {select(p.changeCutoffHours, CUTOFF, hrs, (n) => set("changeCutoffHours", n), !p.patientCanCancel && !p.patientCanReschedule)}
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Reschedules per visit</span>
          {select(p.maxReschedules, RESCHEDULES, (n) => (n === 0 ? "None" : `${n} time${n === 1 ? "" : "s"}`), (n) => set("maxReschedules", n), !p.patientCanReschedule)}
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Full refund if cancelled</span>
          {select(p.fullRefundHours, FULL, (n) => (n === 0 ? "Any time before the visit" : hrs(n)), (n) => set("fullRefundHours", n), !p.patientCanCancel)}
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Refund after that</span>
          {select(p.lateRefundPercent, LATE, (n) => (n === 0 ? "No refund" : `${n}% refund`), (n) => set("lateRefundPercent", n), !p.patientCanCancel || p.fullRefundHours === 0)}
        </label>
      </div>

      {readOnly ? (
        <p className="text-xs text-muted-foreground">Only the clinic owner can change this.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => void save()} disabled={busy} className="uv-btn-primary h-10 px-5 text-sm disabled:opacity-50">
            {busy ? "Saving…" : "Save policy"}
          </button>
          {msg ? (
            <span className={`flex items-center gap-1.5 text-sm ${msg.ok ? "text-brand" : "text-destructive"}`} role="status">
              {msg.ok ? <CheckCircle2 className="size-4" aria-hidden /> : null}
              {msg.text}
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
}
