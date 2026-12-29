"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarSearch, Check, UserX } from "lucide-react";
import { formatIstDateTime } from "@/lib/format-ist";
import type { UnmarkedVisit } from "@/lib/unmarked-visits";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "when", header: "Visit" },
  { id: "doctor", header: "Doctor" },
  { id: "actions", header: "Did they come?", actions: true },
];

/** Staff say whether the patient came, for visits whose time is over. */
export function UnmarkedVisitsPanel({ rows, total, showDoctor = false }: { rows: UnmarkedVisit[]; total: number; showDoctor?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (total === 0) return null;

  async function mark(id: string, action: "complete" | "no_show") {
    setBusy(id);
    setError(null);
    const res = await fetch(`/api/v1/appointments/${encodeURIComponent(id)}/queue`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action }),
    }).catch(() => null);
    if (!res?.ok) {
      const body = (await res?.json().catch(() => null)) as { message?: string } | null;
      setError(body?.message ?? "Could not save. Please try again.");
    } else router.refresh();
    setBusy(null);
  }

  const buttons = (r: UnmarkedVisit) => (
    <div className="flex gap-2">
      <button
        type="button"
        disabled={busy !== null}
        onClick={() => mark(r.id, "complete")}
        aria-label={`Attended: ${r.patientName}`}
        className="uv-btn-secondary h-9 gap-1.5 text-sm"
      >
        <Check className="size-4 text-hue-mint" aria-hidden /> Attended
      </button>
      <button
        type="button"
        disabled={busy !== null}
        onClick={() => mark(r.id, "no_show")}
        aria-label={`Missed: ${r.patientName}`}
        className="uv-btn-secondary h-9 gap-1.5 text-sm"
      >
        <UserX className="size-4 text-hue-peach" aria-hidden /> Missed
      </button>
    </div>
  );

  return (
    <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5" aria-labelledby="unmarked-heading">
      <div className="flex items-center gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-hue-amber-soft text-hue-amber">
          <CalendarSearch className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="unmarked-heading" className="text-base font-semibold">
            Did these patients come?
          </h2>
          <p className="text-sm text-muted-foreground">
            {total === 1 ? "1 past visit is not marked" : `${total} past visits are not marked`}. Patients see your answer.
          </p>
        </div>
      </div>
      {error ? (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <DataList
        listId={showDoctor ? "clinic-unmarked-visits" : "doctor-unmarked-visits"}
        label="Visits not marked"
        columns={COLUMNS.filter((c) => showDoctor || c.id !== "doctor")}
        cardsClassName="flex flex-col divide-y divide-border"
        rows={rows.map((r) => ({
          id: r.id,
          cells: {
            patient: { v: r.patientName },
            when: { v: formatIstDateTime(r.startsAt), sort: new Date(r.startsAt).getTime() },
            doctor: { v: r.doctorName },
            actions: { v: null, node: buttons(r) },
          },
          card: (
            <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{r.patientName}</p>
                <p className="text-[13px] text-muted-foreground">
                  {formatIstDateTime(r.startsAt)}
                  {showDoctor ? ` · ${r.doctorName}` : ""}
                </p>
              </div>
              {buttons(r)}
            </div>
          ),
        }))}
      />
      {total > rows.length ? (
        <p className="text-[13px] text-muted-foreground">Showing the latest {rows.length}. More appear as you mark these.</p>
      ) : null}
    </section>
  );
}
