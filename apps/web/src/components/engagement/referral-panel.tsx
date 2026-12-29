"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Search, Send, Stethoscope, Waypoints, X } from "lucide-react";
import type {
  DoctorReferralDto,
  ReferralDoctorOption,
  ReferralUrgency,
} from "@docbook/business-logic";
import { formatDate } from "@/lib/format-ist";
import { REF_STATUS, URGENCY } from "@/components/engagement/referral-status";
import { askConfirm } from "@/components/ui/ask";

/** Consult: refer this patient to another doctor on DoctorX. */
export function ReferralPanel({
  appointmentId,
  enabled,
}: {
  appointmentId: string;
  enabled: boolean;
}) {
  const [mine, setMine] = useState<DoctorReferralDto[]>([]);
  const [open, setOpen] = useState(false);
  const load = useCallback(async () => {
    const r = await fetch("/api/v1/doctors/me/referrals", {
      cache: "no-store",
    });
    if (r.ok) {
      const j = (await r.json()) as { outgoing: DoctorReferralDto[] };
      setMine(j.outgoing.filter((x) => x.fromAppointmentId === appointmentId));
    }
  }, [appointmentId]);
  useEffect(() => {
    const id = setTimeout(() => void load(), 0);
    return () => clearTimeout(id);
  }, [load]);

  async function withdraw(id: string) {
    if (!(await askConfirm("Withdraw this referral?", { confirmLabel: "Withdraw", destructive: true }))) return;
    const r = await fetch(`/api/v1/doctors/me/referrals/${id}`, {
      method: "DELETE",
    });
    if (r.ok) await load();
  }

  return (
    <section className="uv-panel flex flex-col gap-3 p-4 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Waypoints className="size-4 text-hue-teal" aria-hidden />
          Refer to another doctor
        </h2>
        {!open ? (
          <button
            type="button"
            className="uv-btn-secondary h-9 text-sm"
            disabled={!enabled}
            onClick={() => setOpen(true)}
          >
            <Send className="size-4" aria-hidden />
            Refer
          </button>
        ) : null}
      </div>
      {!enabled && !mine.length ? (
        <p className="text-xs text-muted-foreground">
          You can refer once the patient has checked in.
        </p>
      ) : null}
      {open ? (
        <ReferForm
          appointmentId={appointmentId}
          onDone={() => {
            setOpen(false);
            void load();
          }}
          onCancel={() => setOpen(false)}
        />
      ) : null}
      {mine.length ? (
        <ul className="flex flex-col gap-2">
          {mine.map((r) => (
            <li
              key={r.id}
              className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-border p-3 text-sm"
            >
              <span className="flex min-w-0 items-start gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-hue-teal-soft text-hue-teal">
                  <Stethoscope className="size-4" aria-hidden />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-1.5 font-medium">
                    {r.otherDoctor}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${REF_STATUS[r.status].chip}`}
                    >
                      {REF_STATUS[r.status].label}
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {r.reason} · {formatDate(r.createdAt)}
                    {r.bookedFor
                      ? ` · visit on ${formatDate(r.bookedFor)}`
                      : ""}
                  </span>
                  {r.replyNote ? (
                    <span className="text-xs">Reply: {r.replyNote}</span>
                  ) : null}
                </span>
              </span>
              {r.status === "sent" || r.status === "accepted" ? (
                <button
                  type="button"
                  className="inline-flex items-center gap-0.5 text-xs text-muted-foreground hover:text-destructive"
                  onClick={() => void withdraw(r.id)}
                >
                  <X className="size-3.5" aria-hidden />
                  Withdraw
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function ReferForm({
  appointmentId,
  onDone,
  onCancel,
}: {
  appointmentId: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [q, setQ] = useState("");
  const [options, setOptions] = useState<ReferralDoctorOption[]>([]);
  const [to, setTo] = useState<ReferralDoctorOption | null>(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [urgency, setUrgency] = useState<ReferralUrgency>("routine");
  const [share, setShare] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (to || q.trim().length < 2) return;
    const id = setTimeout(async () => {
      const r = await fetch(
        `/api/v1/doctors/me/referral-doctors?q=${encodeURIComponent(q.trim())}`,
        { cache: "no-store" },
      );
      if (r.ok) setOptions(await r.json());
    }, 250);
    return () => clearTimeout(id);
  }, [q, to]);

  async function send() {
    if (!to) return setError("Choose a doctor.");
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/v1/doctors/me/referrals", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          appointmentId,
          toDoctorProfileId: to.id,
          reason,
          note,
          urgency,
          shareSummary: share,
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.message ?? "Could not send the referral.");
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send the referral.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border p-3">
      {to ? (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-hue-teal-soft px-3 py-2 text-sm">
          <span className="flex items-center gap-2">
            <Check className="size-4 text-hue-teal" aria-hidden />
            <b>{to.name}</b>
            <span className="text-xs text-muted-foreground">
              {to.specialities.join(", ")}
            </span>
          </span>
          <button
            type="button"
            className="text-xs text-muted-foreground underline"
            onClick={() => setTo(null)}
          >
            Change
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <label className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-2.5 size-4 text-muted-foreground"
              aria-hidden
            />
            <input
              className="uv-input h-9 w-full pl-8 text-sm"
              placeholder="Doctor name or speciality, e.g. cardiology"
              aria-label="Find a doctor"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              autoFocus
            />
          </label>
          {q.trim().length >= 2 ? (
            options.length ? (
              <ul className="flex max-h-56 flex-col overflow-auto rounded-lg border border-border">
                {options.map((o) => (
                  <li key={o.id}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted"
                      onClick={() => {
                        setTo(o);
                        setOptions([]);
                      }}
                    >
                      <Stethoscope
                        className="size-4 shrink-0 text-hue-teal"
                        aria-hidden
                      />
                      <span className="font-medium">{o.name}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {o.specialities.join(", ")}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">
                No matching doctors on DoctorX.
              </p>
            )
          ) : null}
        </div>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-56 flex-1 flex-col gap-1 text-xs font-medium text-muted-foreground">
          Reason
          <input
            className="uv-input h-9 text-sm"
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Echo and cardiology opinion for chest pain"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          How soon
          <select
            className="uv-input h-9 w-auto text-sm"
            value={urgency}
            onChange={(e) => setUrgency(e.target.value as ReferralUrgency)}
          >
            {(Object.keys(URGENCY) as ReferralUrgency[]).map((u) => (
              <option key={u} value={u}>
                {URGENCY[u].label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <textarea
        className="uv-input min-h-16 py-2 text-sm"
        rows={2}
        maxLength={1000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Note for the doctor (optional)"
        aria-label="Note for the doctor"
      />
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-[var(--db-brand)]"
          checked={share}
          onChange={(e) => setShare(e.target.checked)}
        />
        Share this visit&apos;s summary (complaints, diagnosis, medicines,
        tests)
      </label>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <button
          type="button"
          className="uv-btn-primary h-9 text-sm"
          disabled={busy}
          onClick={() => void send()}
        >
          {busy ? "Sending…" : "Send referral"}
        </button>
        <button
          type="button"
          className="uv-btn-ghost h-9 text-sm"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
