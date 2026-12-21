"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ClipboardCopy, MessageSquareText, Package, Printer, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { HUE_BAR } from "@/lib/hues";

export const REFILL_AT_OPTIONS = [3, 5, 7, 10] as const;

export type RefillInfo = {
  id: string;
  status: "REQUESTED" | "APPROVED" | "DECLINED";
  note: string | null;
  doctorNote: string | null;
  respondedAt: string | null;
  createdAt: string;
};

export type StockReminder = {
  id: string;
  medicineName: string;
  dosage: string | null;
  times: string[];
  active: boolean;
  pillsLeft: number | null;
  refillAtPills: number;
  stockDaysLeft: number | null;
  stockLevel: "ok" | "low" | "out" | null;
  fromPrescription: boolean;
  refill: RefillInfo | null;
};

async function call(url: string, init: RequestInit): Promise<string | null> {
  try {
    const res = await fetch(url, { ...init, headers: { "content-type": "application/json" } });
    if (res.ok) return null;
    const j = (await res.json().catch(() => null)) as { message?: string } | null;
    return j?.message ?? "Couldn't save. Try again.";
  } catch {
    return "Couldn't save. Try again.";
  }
}

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}

/** Stock bar (mint → amber → rose as it runs low) plus "About N days left". */
export function StockBar({ r }: { r: StockReminder }) {
  if (r.pillsLeft == null) return null;
  const hue = r.stockLevel === "out" ? "rose" : r.stockLevel === "low" ? "amber" : "mint";
  // Full bar at 4× the reorder point (or 30 doses), so the colour change is visible.
  const full = Math.max(r.refillAtPills * 4, 30);
  const pct = Math.max(r.pillsLeft > 0 ? 4 : 0, Math.min(100, Math.round((r.pillsLeft / full) * 100)));
  return (
    <div className="mt-1.5 flex flex-col gap-1">
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={full}
        aria-valuenow={r.pillsLeft}
        aria-label={`${r.pillsLeft} left`}
      >
        <div className={`h-full rounded-full ${HUE_BAR[hue]} transition-[width] duration-500`} style={{ width: `${pct}%` }} />
      </div>
      <p className="text-xs text-muted-foreground">
        {r.pillsLeft === 0
          ? "None left. Time to reorder."
          : `${r.pillsLeft} left${
              r.stockDaysLeft != null ? ` · about ${r.stockDaysLeft} ${r.stockDaysLeft === 1 ? "day" : "days"} left` : ""
            }`}
        {r.stockLevel === "low" ? (
          <Badge tone="amber" className="ml-1.5 align-middle">
            Reorder soon
          </Badge>
        ) : null}
      </p>
    </div>
  );
}

/** Inline editor for tablets left and the reorder point. */
export function StockEditor({ r, onSaved }: { r: StockReminder; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <Package className="size-3.5" aria-hidden />
        {r.pillsLeft == null ? "Track stock" : "Update stock"}
      </button>
    );
  }
  return (
    <form
      className="mt-2 flex flex-wrap items-end gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        const err = await call(`/api/v1/me/medicines/${r.id}`, {
          method: "PATCH",
          body: JSON.stringify({ pillsLeft: f.get("pillsLeft") ?? "", refillAtPills: f.get("refillAtPills") }),
        });
        setBusy(false);
        setError(err);
        if (!err) {
          setOpen(false);
          onSaved();
        }
      }}
    >
      <label className="flex flex-col gap-1 text-xs">
        <span className="font-medium">Tablets/doses left</span>
        <input
          name="pillsLeft"
          type="number"
          min={0}
          max={9999}
          defaultValue={r.pillsLeft ?? ""}
          className="uv-input h-8 w-24 px-2 text-xs"
          autoFocus
        />
      </label>
      <label className="flex flex-col gap-1 text-xs">
        <span className="font-medium">Remind me to reorder at</span>
        <select name="refillAtPills" defaultValue={String(r.refillAtPills)} className="uv-input h-8 w-28 px-2 text-xs">
          {REFILL_AT_OPTIONS.map((n) => (
            <option key={n} value={n}>
              {n} left
            </option>
          ))}
        </select>
      </label>
      <button type="submit" disabled={busy} className="uv-btn-primary h-8 px-3 text-xs">
        Save
      </button>
      <button type="button" className="uv-btn-ghost h-8 px-2 text-xs" onClick={() => setOpen(false)}>
        Cancel
      </button>
      {error ? (
        <p role="alert" className="w-full text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </form>
  );
}

/** "Ask my doctor for a refill" and the status of the latest request. */
export function RefillPanel({ r, onChanged }: { r: StockReminder; onChanged: () => void }) {
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const refill = r.refill;

  async function ask() {
    setBusy(true);
    const err = await call("/api/v1/me/refills", { method: "POST", body: JSON.stringify({ reminderId: r.id, note }) });
    setBusy(false);
    setError(err);
    if (!err) {
      setAsking(false);
      setNote("");
      onChanged();
    }
  }

  async function withdraw(id: string) {
    setBusy(true);
    const err = await call(`/api/v1/me/refills/${id}`, { method: "DELETE" });
    setBusy(false);
    setError(err);
    if (!err) onChanged();
  }

  const status = refill ? (
    <div
      className={`mt-2 rounded-xl border px-3 py-2 text-xs ${
        refill.status === "APPROVED"
          ? "border-hue-mint/30 bg-hue-mint-soft/60"
          : refill.status === "DECLINED"
            ? "border-hue-peach/30 bg-hue-peach-soft/60"
            : "border-hue-sky/30 bg-hue-sky-soft/60"
      }`}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {refill.status === "REQUESTED" ? (
          <Badge tone="sky" dot>
            Refill asked {shortDate(refill.createdAt)}
          </Badge>
        ) : refill.status === "APPROVED" ? (
          <Badge tone="mint">
            <Check aria-hidden />
            Refill approved {refill.respondedAt ? shortDate(refill.respondedAt) : ""}
          </Badge>
        ) : (
          <Badge tone="peach">
            <X aria-hidden />
            Not approved {refill.respondedAt ? shortDate(refill.respondedAt) : ""}
          </Badge>
        )}
        {refill.status === "REQUESTED" ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void withdraw(refill.id)}
            className="ml-auto text-xs font-medium text-muted-foreground hover:text-destructive"
          >
            Withdraw
          </button>
        ) : null}
      </div>
      {refill.doctorNote ? (
        <p className="mt-1.5 text-foreground">
          <span className="text-muted-foreground">Doctor&apos;s note: </span>
          {refill.doctorNote}
        </p>
      ) : null}
      {refill.status === "APPROVED" ? (
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <p className="text-muted-foreground">Show this approval with your original prescription at the pharmacy.</p>
          <Link
            href={`/patient/medicines/refill/${refill.id}/print`}
            className="inline-flex h-7 items-center gap-1 rounded-full bg-card px-2.5 font-medium text-foreground ring-1 ring-border hover:ring-hue-mint"
          >
            <Printer className="size-3.5" aria-hidden />
            Refill slip
          </Link>
        </div>
      ) : null}
      {refill.status === "DECLINED" ? (
        <Link href="/patient/appointments" className="mt-1.5 inline-block font-medium text-brand hover:underline">
          Book a follow-up
        </Link>
      ) : null}
    </div>
  ) : null;

  if (!r.fromPrescription) return status;
  const canAsk = !refill || refill.status !== "REQUESTED";

  return (
    <>
      {status}
      {canAsk && !asking ? (
        <button
          type="button"
          onClick={() => setAsking(true)}
          className="mt-1 inline-flex h-7 items-center gap-1 rounded-full px-2 text-xs font-medium text-hue-lavender hover:bg-hue-lavender-soft"
        >
          <MessageSquareText className="size-3.5" aria-hidden />
          Ask my doctor for a refill
        </button>
      ) : null}
      {asking ? (
        <div className="mt-2 flex flex-col gap-2 rounded-xl border border-border bg-muted/40 p-2.5">
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium">Note for your doctor (optional)</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 300))}
              maxLength={300}
              rows={2}
              className="uv-input min-h-0 px-2 py-1.5 text-xs"
              placeholder="Feeling better, still taking it as prescribed."
            />
            <span className="self-end text-[10px] text-muted-foreground tabular-nums">{note.length}/300</span>
          </label>
          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => void ask()} className="uv-btn-primary h-8 px-3 text-xs">
              Send request
            </button>
            <button type="button" className="uv-btn-ghost h-8 px-2 text-xs" onClick={() => setAsking(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : error ? (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </>
  );
}

/** Copies names and dosage of active medicines, for sharing with any pharmacy. */
export function CopyMedicineList({ reminders }: { reminders: StockReminder[] }) {
  const [copied, setCopied] = useState(false);
  const list = reminders.filter((r) => r.active);
  if (!list.length) return null;
  return (
    <button
      type="button"
      className="uv-btn-ghost h-9 text-sm"
      onClick={async () => {
        const text = list
          .map((r) => `- ${r.medicineName}${r.dosage ? `, ${r.dosage}` : ""}${r.times.length ? `, ${r.times.length} a day` : ""}`)
          .join("\n");
        try {
          await navigator.clipboard.writeText(`My medicines:\n${text}`);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          /* clipboard blocked */
        }
      }}
    >
      {copied ? <Check className="size-4 text-hue-mint" aria-hidden /> : <ClipboardCopy className="size-4" aria-hidden />}
      {copied ? "Copied" : "Copy medicine list"}
    </button>
  );
}
