"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, FileCheck2, FlaskConical, Plus, Search, TestTube2, Upload, X } from "lucide-react";
import { formatDate, formatDateTime } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "phone", header: "Phone" },
  { id: "tests", header: "Tests" },
  { id: "status", header: "Status" },
  { id: "ordered", header: "Ordered" },
  { id: "sample", header: "Sample collected" },
  { id: "result", header: "Result ready" },
  { id: "notes", header: "Notes" },
];

export type LabBoardOrder = {
  id: string;
  status: string;
  patientName: string;
  patientPhone: string | null;
  tests: { code: string; name: string }[];
  notes: string | null;
  createdAt: string;
  sampleAt: string | null;
  resultAt: string | null;
  hasResult: boolean;
};
export type LabPatient = { userId: string; appointmentId: string; name: string; phone: string | null; lastVisit: string };

const CATALOGUE = [
  { code: "CBC", name: "Complete blood count" },
  { code: "FBS", name: "Blood sugar (fasting)" },
  { code: "PPBS", name: "Blood sugar (post-meal)" },
  { code: "HBA1C", name: "HbA1c" },
  { code: "LIPID", name: "Lipid profile" },
  { code: "LFT", name: "Liver function test" },
  { code: "KFT", name: "Kidney function test" },
  { code: "TSH", name: "Thyroid (TSH)" },
  { code: "URINE", name: "Urine routine" },
  { code: "VITD", name: "Vitamin D" },
  { code: "B12", name: "Vitamin B12" },
  { code: "CRP", name: "CRP" },
  { code: "XRAY-CHEST", name: "Chest X-ray" },
  { code: "ECG", name: "ECG" },
  { code: "USG-ABD", name: "Ultrasound abdomen" },
];

const STEPS = [
  { status: "ORDERED", label: "Ordered" },
  { status: "SAMPLE_COLLECTED", label: "Sample collected" },
  { status: "RESULT_READY", label: "Result ready" },
] as const;
const stepIndex = (s: string) =>
  s === "COMPLETED" ? 2 : s === "IN_PROGRESS" ? 1 : Math.max(0, STEPS.findIndex((x) => x.status === s));

const fmt = (iso: string) => formatDateTime(iso);

async function msg(res: Response | null, fallback: string) {
  const j = (await res?.json().catch(() => null)) as { message?: string } | null;
  return j?.message ?? fallback;
}

export function LabClient({ orders, patients }: { orders: LabBoardOrder[]; patients: LabPatient[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [patientKey, setPatientKey] = useState("");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<{ code: string; name: string }[]>([]);
  const [custom, setCustom] = useState("");
  const [notes, setNotes] = useState("");
  const [filter, setFilter] = useState<"active" | "done" | "all">("active");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const fileFor = useRef<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? patients.filter((p) => p.name.toLowerCase().includes(q) || (p.phone ?? "").includes(q)) : patients;
    return list.slice(0, 50);
  }, [patients, query]);

  const shown = orders.filter((o) =>
    filter === "all" ? true : filter === "done" ? ["RESULT_READY", "COMPLETED", "CANCELLED"].includes(o.status) : !["RESULT_READY", "COMPLETED", "CANCELLED"].includes(o.status),
  );

  function toggleTest(t: { code: string; name: string }) {
    setPicked((p) => (p.some((x) => x.code === t.code) ? p.filter((x) => x.code !== t.code) : [...p, t]));
  }

  async function create() {
    const p = patients.find((x) => `${x.userId}:${x.appointmentId}` === patientKey);
    if (!p) return setError("Choose a patient.");
    if (!picked.length) return setError("Pick at least one test.");
    setBusy("create");
    setError(null);
    const res = await fetch("/api/v1/clinics/me/lab-orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ patientUserId: p.userId, appointmentId: p.appointmentId, tests: picked, notes: notes || undefined }),
    }).catch(() => null);
    setBusy(null);
    if (!res?.ok) return setError(await msg(res, "Could not create the order."));
    setOpen(false);
    setPicked([]);
    setNotes("");
    setPatientKey("");
    router.refresh();
  }

  async function setStatus(id: string, status: string) {
    setBusy(id);
    setError(null);
    const res = await fetch(`/api/v1/clinics/me/lab-orders/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status }),
    }).catch(() => null);
    setBusy(null);
    if (!res?.ok) return setError(await msg(res, "Could not update."));
    router.refresh();
  }

  async function upload(file: File) {
    const id = fileFor.current;
    if (!id) return;
    setBusy(id);
    setError(null);
    const body = new FormData();
    body.set("file", file);
    const res = await fetch(`/api/v1/clinics/me/lab-orders/${id}/result`, { method: "POST", body }).catch(() => null);
    setBusy(null);
    if (fileRef.current) fileRef.current.value = "";
    if (!res?.ok) return setError(await msg(res, "Upload failed."));
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <input
        ref={fileRef}
        type="file"
        accept="application/pdf,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void upload(f);
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" className="inline-flex rounded-full border border-border bg-muted/40 p-1 text-sm">
          {(
            [
              ["active", "In progress"],
              ["done", "Ready"],
              ["all", "All"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={filter === k}
              onClick={() => setFilter(k)}
              className={`h-8 rounded-full px-3.5 font-medium ${filter === k ? "bg-background shadow-sm" : "text-muted-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {!open ? (
          <button type="button" className="uv-btn-primary h-10" onClick={() => setOpen(true)}>
            <Plus className="size-4" aria-hidden />
            New lab order
          </button>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {open ? (
        <section className="uv-panel db-pop-in flex flex-col gap-4 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">New lab order</h2>
            <button type="button" className="rounded-full p-1 text-muted-foreground hover:bg-muted" onClick={() => setOpen(false)} aria-label="Close">
              <X className="size-4" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Find patient</span>
              <span className="relative">
                <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <input className="uv-input h-10 ps-9" placeholder="Name or phone" value={query} onChange={(e) => setQuery(e.target.value)} />
              </span>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Patient</span>
              <select className="uv-input h-10" value={patientKey} onChange={(e) => setPatientKey(e.target.value)}>
                <option value="">{patients.length ? `Choose from recent visits (${matches.length})` : "No recent visits"}</option>
                {matches.map((p) => (
                  <option key={`${p.userId}:${p.appointmentId}`} value={`${p.userId}:${p.appointmentId}`}>
                    {p.name}
                    {p.phone ? ` · ${p.phone}` : ""} · {formatDate(p.lastVisit)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Tests</span>
            <div className="flex flex-wrap gap-1.5">
              {CATALOGUE.map((t) => {
                const on = picked.some((x) => x.code === t.code);
                return (
                  <button
                    key={t.code}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleTest(t)}
                    className={`inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-medium transition-colors ${
                      on ? "border-brand bg-brand-soft text-brand" : "border-border text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {on ? <Check className="size-3" aria-hidden /> : null}
                    {t.name}
                  </button>
                );
              })}
              {picked
                .filter((p) => !CATALOGUE.some((c) => c.code === p.code))
                .map((p) => (
                  <button
                    key={p.code}
                    type="button"
                    onClick={() => toggleTest(p)}
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-brand bg-brand-soft px-3 text-xs font-medium text-brand"
                  >
                    <Check className="size-3" aria-hidden />
                    {p.name}
                  </button>
                ))}
            </div>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const name = custom.trim();
                if (!name) return;
                toggleTest({ code: name.toUpperCase().replace(/[^A-Z0-9]+/g, "-").slice(0, 60), name });
                setCustom("");
              }}
            >
              <input className="uv-input h-9 max-w-xs text-sm" placeholder="Other test" aria-label="Other test name" value={custom} onChange={(e) => setCustom(e.target.value)} />
              <button type="submit" className="uv-btn-ghost h-9">
                Add
              </button>
            </form>
          </div>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Notes (optional)</span>
            <input className="uv-input h-10" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. fasting sample" />
          </label>
          <button type="button" className="uv-btn-primary h-10 w-fit" disabled={busy === "create"} onClick={() => void create()}>
            {busy === "create" ? "Saving…" : `Create order${picked.length ? ` (${picked.length} test${picked.length > 1 ? "s" : ""})` : ""}`}
          </button>
        </section>
      ) : null}

      {shown.length === 0 ? (
        <div className="uv-panel flex flex-col items-center gap-2 p-8 text-center text-sm text-muted-foreground">
          <FlaskConical className="size-6 text-brand" aria-hidden />
          {filter === "active" ? "No orders in progress." : "No lab orders here yet."}
        </div>
      ) : (
        <DataList
          listId="clinic-lab-orders"
          label="Lab orders"
          columns={COLUMNS}
          cardsClassName="flex flex-col gap-2"
          rows={shown.map((o) => {
            const idx = stepIndex(o.status);
            const cancelled = o.status === "CANCELLED";
            return {
              id: o.id,
              cells: {
                patient: { v: o.patientName },
                phone: { v: o.patientPhone },
                tests: { v: o.tests.map((x) => x.name).join(", ") },
                status: { v: cancelled ? "Cancelled" : STEPS[idx]?.label },
                ordered: { v: fmt(o.createdAt), sort: o.createdAt },
                sample: { v: o.sampleAt ? fmt(o.sampleAt) : null, sort: o.sampleAt },
                result: { v: o.resultAt ? fmt(o.resultAt) : null, sort: o.resultAt },
                notes: { v: o.notes },
              },
              card: (
                <div className={`uv-panel flex flex-col gap-3 p-4 ${cancelled ? "opacity-60" : ""}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold">{o.patientName}</p>
                      <p className="text-xs text-muted-foreground">
                        {[o.patientPhone, `Ordered ${fmt(o.createdAt)}`].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    {cancelled ? <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">Cancelled</span> : null}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {o.tests.map((t) => (
                      <span key={t.code} className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs">
                        <TestTube2 className="size-3 text-brand" aria-hidden />
                        {t.name}
                      </span>
                    ))}
                  </div>
                  {o.notes ? <p className="text-xs text-muted-foreground">{o.notes}</p> : null}
                  {!cancelled ? (
                    <ol className="grid grid-cols-3 gap-1">
                      {STEPS.map((s, i) => (
                        <li key={s.status} className="flex flex-col gap-1">
                          <span className={`h-1.5 rounded-full ${i <= idx ? "bg-brand" : "bg-muted"}`} />
                          <span className={`text-[11px] ${i <= idx ? "font-medium text-foreground" : "text-muted-foreground"}`}>
                            {s.label}
                            {i === 1 && o.sampleAt ? ` · ${fmt(o.sampleAt)}` : ""}
                            {i === 2 && o.resultAt ? ` · ${fmt(o.resultAt)}` : ""}
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : null}
                  {!cancelled ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {idx === 0 ? (
                        <button
                          type="button"
                          className="uv-btn-secondary h-9"
                          disabled={busy === o.id}
                          onClick={() => void setStatus(o.id, "SAMPLE_COLLECTED")}
                        >
                          <TestTube2 className="size-4" aria-hidden />
                          Sample collected
                        </button>
                      ) : null}
                      {!o.hasResult ? (
                        <button
                          type="button"
                          className="uv-btn-primary h-9"
                          disabled={busy === o.id}
                          onClick={() => {
                            fileFor.current = o.id;
                            fileRef.current?.click();
                          }}
                        >
                          <Upload className="size-4" aria-hidden />
                          {busy === o.id ? "Uploading…" : "Upload result"}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-brand">
                          <FileCheck2 className="size-4" aria-hidden />
                          Sent to the patient&apos;s health record
                        </span>
                      )}
                      {idx < 2 ? (
                        <button
                          type="button"
                          className="uv-btn-ghost h-9 text-muted-foreground"
                          disabled={busy === o.id}
                          onClick={() => void setStatus(o.id, "CANCELLED")}
                        >
                          Cancel order
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ),
            };
          })}
        />
      )}
    </div>
  );
}
