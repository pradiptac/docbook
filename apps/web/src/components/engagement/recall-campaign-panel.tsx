"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, Megaphone, Send } from "lucide-react";
import type { RecallCampaignDto, RecallReason } from "@docbook/business-logic";
import { formatDate } from "@/lib/format-ist";
import { templatesForMonth } from "@/lib/seasonal-templates";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { askConfirm } from "@/components/ui/ask";

const COLUMNS: DataListColumn[] = [
  { id: "date", header: "Sent on" },
  { id: "who", header: "Who" },
  { id: "doctor", header: "Doctor" },
  { id: "message", header: "Message" },
  { id: "sent", header: "Sent", align: "right" },
  { id: "booked", header: "Booked", align: "right" },
  { id: "pct", header: "Booked (%)", align: "right" },
];

// IST month, so a late-evening visit on the 31st still sees the right season.
const TEMPLATES = templatesForMonth(new Date(Date.now() + 5.5 * 3_600_000).getUTCMonth() + 1);

const REASON_LABEL: Record<RecallReason, string> = {
  follow_up: "Follow-up overdue",
  feeling_worse: "Not feeling better",
  medicines_ending: "Medicines running out",
};

/** Send the recall message to everyone on the list at once, and see who booked. */
export function RecallCampaignPanel({
  api,
  initialReason,
  doctors,
}: {
  /** "/api/v1/doctors/me" or "/api/v1/clinics/me" */
  api: string;
  initialReason: RecallReason | null;
  /** Clinic only: narrow to one doctor. */
  doctors?: Array<{ slug: string; name: string }>;
}) {
  const router = useRouter();
  const [reason, setReason] = useState<string>(initialReason ?? "");
  const [doctor, setDoctor] = useState("");
  const [message, setMessage] = useState("");
  const [reach, setReach] = useState<{ reach: number; skipped: number } | null>(
    null,
  );
  const [past, setPast] = useState<RecallCampaignDto[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const loadPast = useCallback(async () => {
    const r = await fetch(`${api}/recall/campaigns`, { cache: "no-store" });
    if (r.ok) setPast(await r.json());
  }, [api]);
  useEffect(() => {
    const id = setTimeout(() => void loadPast(), 0);
    return () => clearTimeout(id);
  }, [loadPast]);
  useEffect(() => {
    const id = setTimeout(async () => {
      const q = new URLSearchParams({
        preview: "1",
        ...(reason ? { reason } : {}),
        ...(doctor ? { doctor } : {}),
      });
      const r = await fetch(`${api}/recall/campaigns?${q}`, {
        cache: "no-store",
      });
      setReach(r.ok ? await r.json() : null);
    }, 150);
    return () => clearTimeout(id);
  }, [api, reason, doctor]);

  async function send() {
    if (!reach?.reach) return;
    if (
      !(await askConfirm(
        `Send the recall message to ${reach.reach} patient${reach.reach === 1 ? "" : "s"}?`,
          { confirmLabel: "Send" },
      ))
    )
      return;
    setBusy(true);
    setNote(null);
    try {
      const r = await fetch(`${api}/recall/campaigns`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          reason: reason || null,
          doctorSlug: doctor || null,
          message,
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.message ?? "Could not send.");
      setNote({
        ok: true,
        text: `Sent to ${j.sent} patient${j.sent === 1 ? "" : "s"}.`,
      });
      setMessage("");
      setReach({ reach: 0, skipped: (reach?.skipped ?? 0) + j.sent });
      await loadPast();
      router.refresh();
    } catch (e) {
      setNote({
        ok: false,
        text: e instanceof Error ? e.message : "Could not send.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="uv-panel flex flex-col gap-3 p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <span className="grid size-7 place-items-center rounded-lg bg-hue-peach-soft text-hue-peach">
          <Megaphone className="size-4" aria-hidden />
        </span>
        Recall campaign
      </h2>
      <p className="text-xs text-muted-foreground">
        Message everyone below at once with a link to book. Patients reminded in
        the last week are skipped.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Who
          <select
            className="uv-input h-9 w-auto text-sm"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          >
            <option value="">Everyone on the list</option>
            {(Object.keys(REASON_LABEL) as RecallReason[]).map((r) => (
              <option key={r} value={r}>
                {REASON_LABEL[r]}
              </option>
            ))}
          </select>
        </label>
        {doctors?.length ? (
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            Doctor
            <select
              className="uv-input h-9 w-auto text-sm"
              value={doctor}
              onChange={(e) => setDoctor(e.target.value)}
            >
              <option value="">All doctors</option>
              {doctors.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Template
          <select
            className="uv-input h-9 w-auto text-sm"
            value=""
            onChange={(e) => {
              const t = TEMPLATES.find((x) => x.key === e.target.value);
              if (t) setMessage(t.text);
            }}
          >
            <option value="">Pick a seasonal line</option>
            {TEMPLATES.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
                {t.inSeason ? " · in season" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-60 flex-1 flex-col gap-1 text-xs font-medium text-muted-foreground">
          Personal line (optional)
          <input
            className="uv-input h-9 text-sm"
            maxLength={300}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="e.g. Free BP and sugar check this week"
          />
        </label>
        <button
          type="button"
          className="uv-btn-primary h-9 text-sm"
          disabled={busy || !reach?.reach}
          onClick={() => void send()}
        >
          <Send className="size-4" aria-hidden />
          {busy ? "Sending…" : reach ? `Send to ${reach.reach}` : "Send"}
        </button>
      </div>
      {reach?.skipped ? (
        <p className="text-xs text-muted-foreground">
          {reach.skipped} reminded in the last week will be skipped.
        </p>
      ) : null}
      {note ? (
        <p
          role={note.ok ? "status" : "alert"}
          className={`text-xs ${note.ok ? "text-hue-mint" : "text-destructive"}`}
        >
          {note.text}
        </p>
      ) : null}

      {past.length ? (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <h3 className="text-xs font-medium text-muted-foreground">
            Past campaigns
          </h3>
          <DataList
            listId={doctors ? "clinic-recall-campaigns" : "doctor-recall-campaigns"}
            label="Past campaigns"
            columns={COLUMNS.filter((c) => doctors || c.id !== "doctor")}
            cardsClassName="flex flex-col gap-1.5"
            rows={past.map((c) => ({
              id: c.id,
              cells: {
                date: { v: formatDate(c.createdAt), sort: c.createdAt },
                who: { v: c.reason ? REASON_LABEL[c.reason] : "Everyone" },
                doctor: { v: c.doctorName },
                message: { v: c.message },
                sent: { v: c.sent },
                booked: { v: c.booked },
                pct: { v: c.bookedPct },
              },
              card: (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-sm">
                  <span className="flex min-w-0 flex-col">
                    <span className="font-medium">
                      {formatDate(c.createdAt)} · {c.reason ? REASON_LABEL[c.reason] : "Everyone"}
                      {c.doctorName ? ` · ${c.doctorName}` : ""}
                    </span>
                    {c.message ? <span className="truncate text-xs text-muted-foreground">“{c.message}”</span> : null}
                  </span>
                  <span className="flex items-center gap-2 text-xs">
                    <span className="rounded-full bg-hue-sky-soft px-2 py-0.5 font-medium tabular-nums text-hue-sky">{c.sent} sent</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-hue-mint-soft px-2 py-0.5 font-medium tabular-nums text-hue-mint">
                      <CalendarCheck className="size-3" aria-hidden />
                      {c.booked} booked
                      {c.bookedPct != null ? ` (${c.bookedPct}%)` : ""}
                    </span>
                  </span>
                </div>
              ),
            }))}
          />
        </div>
      ) : null}
    </section>
  );
}
