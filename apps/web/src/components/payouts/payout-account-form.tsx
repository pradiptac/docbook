"use client";

import { useState } from "react";
import { BadgeCheck, Landmark, Loader2, Smartphone } from "lucide-react";
import type { PayoutAccountView } from "@docbook/business-logic";
import { Badge } from "@/components/ui/badge";

const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const UPI_RE = /^[\w.-]+@[\w]+$/;

/** Bank account / UPI for payouts. The full account number is never sent back. */
export function PayoutAccountForm({ endpoint, initial }: { endpoint: string; initial: PayoutAccountView | null }) {
  const [saved, setSaved] = useState(initial);
  const [name, setName] = useState(initial?.accountName ?? "");
  const [number, setNumber] = useState("");
  const [ifsc, setIfsc] = useState(initial?.ifsc ?? "");
  const [upi, setUpi] = useState(initial?.upiId ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const ifscBad = ifsc.trim() !== "" && !IFSC_RE.test(ifsc.trim().toUpperCase());
  const upiBad = upi.trim() !== "" && !UPI_RE.test(upi.trim());

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(endpoint, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          accountName: name,
          accountNumber: number || null,
          ifsc: ifsc.trim().toUpperCase() || null,
          upiId: upi.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ ok: false, text: data.message ?? "Could not save. Try again." });
        return;
      }
      setSaved(data.account);
      setNumber("");
      setMsg({ ok: true, text: "Saved. Our team checks new details before the next payout." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="uv-panel flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <span className="inline-flex size-7 items-center justify-center rounded-lg bg-hue-sky-soft text-hue-sky">
            <Landmark className="size-4" aria-hidden />
          </span>
          Payout account
        </h2>
        {saved ? (
          saved.verifiedAt ? (
            <Badge tone="mint">
              <BadgeCheck aria-hidden /> Checked
            </Badge>
          ) : (
            <Badge tone="amber">Waiting for a check</Badge>
          )
        ) : (
          <Badge tone="peach">Not added yet</Badge>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Add a bank account, a UPI ID, or both. We show only the last 4 digits of the account number after saving.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-medium">
          Account holder name
          <input className="uv-input h-9" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} autoComplete="name" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Account number
          <input
            className="uv-input h-9"
            value={number}
            onChange={(e) => setNumber(e.target.value.replace(/[^\d\s]/g, ""))}
            inputMode="numeric"
            autoComplete="off"
            placeholder={saved?.accountLast4 ? `Saved: •••• ${saved.accountLast4} (leave empty to keep)` : "9 to 18 digits"}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          IFSC
          <input
            className="uv-input h-9 uppercase"
            value={ifsc}
            onChange={(e) => setIfsc(e.target.value.toUpperCase())}
            maxLength={11}
            placeholder="HDFC0001234"
            aria-invalid={ifscBad}
          />
          {ifscBad ? <span className="font-normal text-destructive">11 characters: 4 letters, 0, then 6 letters or digits.</span> : null}
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          <span className="inline-flex items-center gap-1">
            <Smartphone className="size-3.5 text-hue-lavender" aria-hidden /> UPI ID (optional)
          </span>
          <input className="uv-input h-9" value={upi} onChange={(e) => setUpi(e.target.value)} placeholder="name@bank" aria-invalid={upiBad} />
          {upiBad ? <span className="font-normal text-destructive">Use the form name@bank.</span> : null}
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="uv-btn-primary h-9 px-4 text-sm" disabled={busy || ifscBad || upiBad}>
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          Save payout account
        </button>
        {msg ? (
          <p role="status" className={msg.ok ? "text-xs text-success" : "text-xs text-destructive"}>
            {msg.text}
          </p>
        ) : null}
      </div>
    </form>
  );
}
