"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, Check, ChevronDown, FileText, Pill, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { HUE_TILE, hueFor } from "@/lib/hues";
import { formatDate } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "medicine", header: "Medicine" },
  { id: "dose", header: "Dose" },
  { id: "asked", header: "Asked" },
  { id: "prescribed", header: "Prescribed" },
  { id: "last", header: "Last visit" },
  { id: "note", header: "Patient's note" },
  { id: "status", header: "Status" },
  { id: "answer", header: "Your note" },
];

type Row = {
  id: string;
  medicineName: string;
  note: string | null;
  status: "REQUESTED" | "APPROVED" | "DECLINED";
  doctorNote: string | null;
  respondedAt: string | null;
  createdAt: string;
  patientName: string;
  dosage: string | null;
  frequency: string | null;
  duration: string | null;
  prescription: {
    id: string;
    date: string;
    notes: string | null;
    items: { medicineName: string; dosage: string; frequency: string; duration: string }[];
  } | null;
  lastVisitAt: string | null;
};

const APPROVE_NOTES = ["Continue for 30 days", "Continue for 15 days", "Continue for 3 months"];
const DECLINE_NOTES = [
  "Please book a visit first",
  "Please book a follow-up so I can review this",
  "Get the tests done first and share the report",
];

function fmt(iso: string | null) {
  if (!iso) return "No visit yet";
  return formatDate(iso);
}

function RefillCard({ r }: { r: Row }) {
  const router = useRouter();
  const [mode, setMode] = useState<"APPROVED" | "DECLINED" | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!mode) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/doctors/me/refills/${r.id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision: mode, note }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => null)) as { message?: string } | null;
        setError(j?.message ?? "Couldn't save. Try again.");
        return;
      }
      setMode(null);
      router.refresh();
    } catch {
      setError("Couldn't save. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const open = r.status === "REQUESTED";
  const suggestions = mode === "DECLINED" ? DECLINE_NOTES : APPROVE_NOTES;

  return (
        <div className={`uv-panel flex flex-col gap-2 p-4 ${open ? "" : "opacity-80"}`}>
      <div className="flex items-start gap-3">
        <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${HUE_TILE[hueFor(r.medicineName)]}`}>
          <Pill className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="font-medium">{r.patientName}</p>
            {open ? (
              <Badge tone="sky" dot>
                Waiting
              </Badge>
            ) : r.status === "APPROVED" ? (
              <Badge tone="mint">Approved</Badge>
            ) : (
              <Badge tone="peach">Declined</Badge>
            )}
          </div>
          <p className="text-sm">
            {r.medicineName}
            <span className="text-muted-foreground">{[r.dosage, r.frequency, r.duration].filter(Boolean).map((x) => ` · ${x}`)}</span>
          </p>
          <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
            <span>Asked {fmt(r.createdAt)}</span>
            <span className="inline-flex items-center gap-1">
              <FileText className="size-3 text-hue-lavender" aria-hidden />
              Prescribed {r.prescription ? fmt(r.prescription.date) : "unknown"}
            </span>
            <span className="inline-flex items-center gap-1">
              <CalendarCheck className="size-3 text-hue-teal" aria-hidden />
              Last visit {fmt(r.lastVisitAt)}
            </span>
          </p>
        </div>
      </div>

      {r.note ? (
        <p className="rounded-xl bg-muted px-3 py-2 text-sm">
          <span className="text-muted-foreground">Patient&apos;s note: </span>
          {r.note}
        </p>
      ) : null}

      {r.prescription ? (
        <details className="group rounded-xl border border-border px-3 py-2 text-sm">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-muted-foreground">
            <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden />
            Original prescription, {fmt(r.prescription.date)}
          </summary>
          <ul className="mt-2 flex flex-col gap-1">
            {r.prescription.items.map((i, k) => (
              <li key={k} className={i.medicineName === r.medicineName ? "font-medium" : "text-muted-foreground"}>
                {i.medicineName} · {i.dosage} · {i.frequency} · {i.duration}
              </li>
            ))}
          </ul>
          {r.prescription.notes ? <p className="mt-1.5 text-xs text-muted-foreground">{r.prescription.notes}</p> : null}
        </details>
      ) : null}

      {!open && r.doctorNote ? (
        <p className="text-xs text-muted-foreground">
          Your note: <span className="text-foreground">{r.doctorNote}</span>
        </p>
      ) : null}

      {open && !mode ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="uv-btn-primary h-9 text-sm" onClick={() => { setMode("APPROVED"); setNote(""); }}>
            <Check className="size-4" aria-hidden />
            Approve
          </button>
          <button type="button" className="uv-btn-ghost h-9 text-sm" onClick={() => { setMode("DECLINED"); setNote(DECLINE_NOTES[0]!); }}>
            <X className="size-4" aria-hidden />
            Decline
          </button>
        </div>
      ) : null}

      {open && mode ? (
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-muted/40 p-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">{mode === "APPROVED" ? "Note for the patient (optional)" : "Tell the patient what to do next"}</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 300))}
              maxLength={300}
              rows={2}
              required={mode === "DECLINED"}
              className="uv-input min-h-0 px-2 py-1.5 text-sm"
            />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((s, i) => (
              <button
                key={s}
                type="button"
                onClick={() => setNote(s)}
                className={`h-7 rounded-full px-2.5 text-xs font-medium ${HUE_TILE[mode === "APPROVED" ? (["mint", "teal", "sky"] as const)[i]! : (["peach", "amber", "lavender"] as const)[i]!]}`}
              >
                {s}
              </button>
            ))}
          </div>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy || (mode === "DECLINED" && !note.trim())}
              onClick={() => void submit()}
              className="uv-btn-primary h-9 text-sm"
            >
              {mode === "APPROVED" ? "Approve refill" : "Decline"}
            </button>
            <button type="button" className="uv-btn-ghost h-9 text-sm" onClick={() => setMode(null)}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
        </div>
  );
}

const refillCells = (r: Row) => ({
  patient: { v: r.patientName },
  medicine: { v: r.medicineName },
  dose: { v: [r.dosage, r.frequency, r.duration].filter(Boolean).join(", ") || null },
  asked: { v: formatDate(r.createdAt), sort: r.createdAt },
  prescribed: { v: r.prescription ? formatDate(r.prescription.date) : null, sort: r.prescription?.date },
  last: { v: r.lastVisitAt ? formatDate(r.lastVisitAt) : null, sort: r.lastVisitAt },
  note: { v: r.note },
  status: { v: r.status === "REQUESTED" ? "Waiting" : r.status === "APPROVED" ? "Approved" : "Declined" },
  answer: { v: r.doctorNote },
});

export function RefillInbox({ rows }: { rows: Row[] }) {
  const open = rows.filter((r) => r.status === "REQUESTED");
  const done = rows.filter((r) => r.status !== "REQUESTED");
  if (!rows.length) {
    return (
      <div className="uv-panel flex items-center gap-3 p-5">
        <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${HUE_TILE.mint}`}>
          <Pill className="size-5" aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="font-medium">No refill requests yet</p>
          <p className="text-sm text-muted-foreground">
            When a patient asks to continue a medicine you prescribed, it shows up here.
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          Waiting for you
          <Badge tone={open.length ? "amber" : "muted"}>{open.length}</Badge>
        </h2>
        {open.length ? (
          <DataList
            listId="doctor-refills-open"
            label="Waiting for you"
            cardsClassName="grid items-start gap-2 lg:grid-cols-2"
            columns={COLUMNS}
            rows={open.map((r) => ({ id: r.id, cells: refillCells(r), card: <RefillCard r={r} /> }))}
          />
        ) : (
          <p className="text-sm text-muted-foreground">All caught up.</p>
        )}
      </section>
      {done.length ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-base font-semibold">Answered</h2>
          <DataList
            listId="doctor-refills-answered"
            label="Answered"
            cardsClassName="grid items-start gap-2 lg:grid-cols-2"
            columns={COLUMNS}
            rows={done.map((r) => ({ id: r.id, cells: refillCells(r), card: <RefillCard r={r} /> }))}
          />
        </section>
      ) : null}
    </div>
  );
}
