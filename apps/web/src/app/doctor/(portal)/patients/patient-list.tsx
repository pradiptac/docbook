"use client";

import { useState } from "react";
import { BellRing, Check, Phone } from "lucide-react";
import type { MyPatient } from "@docbook/business-logic";

const STATE: Record<MyPatient["state"], { label: string; cls: string }> = {
  overdue: { label: "Follow-up overdue", cls: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300" },
  due: { label: "Follow-up due", cls: "bg-brand-soft text-brand" },
  lapsed: { label: "Not seen lately", cls: "bg-muted text-muted-foreground" },
  active: { label: "Recent", cls: "bg-muted text-muted-foreground" },
};

const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export function PatientList({ patients }: { patients: MyPatient[] }) {
  const [sent, setSent] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  async function remind(p: MyPatient) {
    setBusy(p.key);
    const res = await fetch("/api/v1/me/patients/recall", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ patientUserId: p.patientUserId, familyMemberId: p.familyMemberId }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    setSent((s) => ({ ...s, [p.key]: res?.ok ? "Reminder sent" : (body.message ?? "Could not send") }));
    setBusy(null);
  }

  if (!patients.length) {
    return (
      <div className="uv-panel p-8 text-center text-sm text-muted-foreground">
        No patients here yet. Completed visits show up in this list.
      </div>
    );
  }

  return (
    <ul className="uv-panel divide-y divide-border">
      {patients.map((p) => {
        const s = STATE[p.state];
        const recent = !p.canRecall && p.lastRecallAt;
        const note = sent[p.key];
        return (
          <li key={p.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-medium">{p.name}</span>
              <span className="text-xs text-muted-foreground">
                {p.visits} {p.visits === 1 ? "visit" : "visits"} · last {day(p.lastVisit)}
                {p.followUpDue ? ` · follow-up ${day(p.followUpDue)}` : ""}
              </span>
            </div>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.cls}`}>{s.label}</span>
            {p.phone ? (
              <a href={`tel:${p.phone}`} className="uv-btn-ghost h-8 px-2 text-xs" aria-label={`Call ${p.name}`}>
                <Phone className="size-3.5" aria-hidden />
              </a>
            ) : null}
            {note ? (
              <span className="inline-flex items-center gap-1 text-xs text-brand">
                <Check className="size-3.5" aria-hidden /> {note}
              </span>
            ) : recent ? (
              <span className="text-xs text-muted-foreground">Reminded {day(p.lastRecallAt!)}</span>
            ) : (
              <button
                type="button"
                disabled={busy === p.key}
                onClick={() => void remind(p)}
                className="uv-btn-secondary h-8 gap-1.5 px-3 text-xs disabled:opacity-50"
              >
                <BellRing className="size-3.5" aria-hidden />
                Send reminder
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
