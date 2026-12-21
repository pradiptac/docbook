"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  BookmarkPlus,
  CheckCircle2,
  ClipboardList,
  FileText,
  History,
  Play,
  Plus,
  Printer,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { FollowUpPicker } from "@/components/engagement/follow-up-picker";
import { StatusBadge } from "@/components/ui/status-badge";
import { useConfirm } from "@/components/ui/confirm-dialog";

type RxLine = { medicineName: string; dosage: string; frequency: string; duration: string; instructions?: string | null };
type Template = { id: string; name: string; notes: string | null; items: RxLine[] };
export type Workspace = {
  id: string;
  status: string;
  modality: string;
  startsAt: string;
  tokenNumber: number | null;
  place: string | null;
  patient: { name: string; bookedBy: string | null; relationship: string | null; age: number | null; phone: string | null };
  intake: {
    symptoms: string | null;
    sinceWhen: string | null;
    allergies: string | null;
    currentMedicines: string | null;
    notes: string | null;
  } | null;
  note: { chiefComplaint: string; examination: string; assessment: string; plan: string; vitals: Record<string, string> } | null;
  prescription: { id: string; notes: string; items: RxLine[] } | null;
  followUp: { dueDate: string; note: string | null } | null;
  history: { id: string; startsAt: string; chiefComplaint: string | null; assessment: string | null; plan: string | null; medicines: string[]; items: RxLine[] }[];
  records: { id: string; title: string; kind: string; recordDate: string; url: string }[];
  vitals: { type: string; value: number; value2: number | null; context: string | null; takenAt: string }[];
};

const SINCE: Record<string, string> = {
  sinceToday: "Today",
  since2to3: "2–3 days",
  sinceWeek: "About a week",
  sinceMonth: "About a month",
  sinceLonger: "Longer than a month",
};
const VITAL_FIELDS = [
  { key: "bp", label: "BP", placeholder: "120/80" },
  { key: "pulse", label: "Pulse", placeholder: "72" },
  { key: "temp", label: "Temp °F", placeholder: "98.6" },
  { key: "spo2", label: "SpO2 %", placeholder: "98" },
  { key: "weight", label: "Weight kg", placeholder: "" },
  { key: "sugar", label: "Sugar", placeholder: "" },
] as const;
const FREQ = ["1-0-1", "1-0-0", "0-0-1", "1-1-1", "OD", "BD", "TDS", "SOS", "HS"];
const DUR = ["3 days", "5 days", "7 days", "10 days", "14 days", "1 month"];
const EMPTY: RxLine = { medicineName: "", dosage: "", frequency: "1-0-1", duration: "5 days", instructions: "" };

const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(
    new Date(iso.length === 10 ? `${iso}T06:00:00Z` : iso),
  );
const fmtTime = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }).format(
    new Date(iso),
  );

async function errorText(res: Response | null, fallback: string) {
  const j = (await res?.json().catch(() => null)) as { message?: string } | null;
  return j?.message ?? fallback;
}

export function ConsultWorkspace({ initial }: { initial: Workspace }) {
  const router = useRouter();
  const [ws, setWs] = useState(initial);
  const [tab, setTab] = useState<"history" | "records">("history");
  const [note, setNote] = useState(
    initial.note ?? { chiefComplaint: initial.intake?.symptoms ?? "", examination: "", assessment: "", plan: "", vitals: {} },
  );
  const [lines, setLines] = useState<RxLine[]>(initial.prescription?.items.length ? initial.prescription.items : [{ ...EMPTY }]);
  const [rxNotes, setRxNotes] = useState(initial.prescription?.notes ?? "");
  const [templates, setTemplates] = useState<Template[]>([]);
  const [favourites, setFavourites] = useState<RxLine[]>([]);
  const [advice, setAdvice] = useState<string[]>([]);
  const [flash, setFlash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  const started = ws.status === "IN_CONSULTATION" || ws.status === "COMPLETED";

  useEffect(() => {
    let alive = true;
    void fetch("/api/v1/me/rx-templates", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { templates: Template[]; favourites: RxLine[]; advice: string[] } | null) => {
        if (!alive || !j) return;
        setTemplates(j.templates);
        setFavourites(j.favourites);
        setAdvice(j.advice);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), 2500);
    return () => clearTimeout(id);
  }, [flash]);

  const patientVitals = useMemo(
    () =>
      ws.vitals.map((v) => ({
        ...v,
        text: v.type === "bp" ? `${v.value}/${v.value2}` : String(v.value),
      })),
    [ws.vitals],
  );

  async function queueAction(action: "check_in" | "start_consult" | "complete") {
    setBusy(action);
    setError(null);
    const res = await fetch(`/api/v1/appointments/${ws.id}/queue`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action }),
    }).catch(() => null);
    setBusy(null);
    if (!res?.ok) return setError(await errorText(res, "Could not update the visit."));
    const next = action === "check_in" ? "CHECKED_IN" : action === "start_consult" ? "IN_CONSULTATION" : "COMPLETED";
    setWs((w) => ({ ...w, status: next }));
    router.refresh();
  }

  async function saveNote() {
    setBusy("note");
    setError(null);
    const vitalsJson = Object.fromEntries(Object.entries(note.vitals).filter(([, v]) => String(v).trim()));
    const res = await fetch(`/api/v1/appointments/${ws.id}/visit-note`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chiefComplaint: note.chiefComplaint,
        examination: note.examination,
        assessment: note.assessment,
        plan: note.plan,
        vitalsJson,
      }),
    }).catch(() => null);
    setBusy(null);
    if (!res?.ok) return setError(await errorText(res, "Could not save the note."));
    setFlash("Notes saved");
  }

  async function saveRx() {
    setBusy("rx");
    setError(null);
    const res = await fetch(`/api/v1/me/consult/${ws.id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ items: lines.filter((l) => l.medicineName.trim()), notes: rxNotes }),
    }).catch(() => null);
    setBusy(null);
    if (!res?.ok) return setError(await errorText(res, "Could not save the prescription."));
    const j = (await res.json()) as { id: string };
    setWs((w) => ({ ...w, prescription: { id: j.id, notes: rxNotes, items: lines } }));
    setFlash("Prescription sent to the patient");
  }

  async function saveTemplate() {
    const name = window.prompt("Name this template (e.g. Viral fever adult)");
    if (!name?.trim()) return;
    const res = await fetch("/api/v1/me/rx-templates", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, items: lines.filter((l) => l.medicineName.trim()), notes: rxNotes }),
    }).catch(() => null);
    if (!res?.ok) return setError(await errorText(res, "Could not save the template."));
    const tpl = (await res.json()) as Template;
    setTemplates((prev) => [...prev, tpl].sort((a, b) => a.name.localeCompare(b.name)));
    setFlash("Template saved");
  }

  async function removeTemplate(id: string) {
    const ok = await confirm({
      title: "Delete this template?",
      description: "Prescriptions already written with it are not affected.",
      confirmLabel: "Delete template",
      destructive: true,
    });
    if (!ok) return;
    await fetch(`/api/v1/me/rx-templates/${id}`, { method: "DELETE" });
    setTemplates((prev) => prev.filter((t) => t.id !== id));
  }

  function applyTemplate(tpl: Template) {
    setLines((prev) => {
      const kept = prev.filter((l) => l.medicineName.trim());
      return [...kept, ...tpl.items.map((i) => ({ ...i, instructions: i.instructions ?? "" }))];
    });
    if (tpl.notes && !rxNotes.includes(tpl.notes)) setRxNotes((n) => (n ? `${n}\n${tpl.notes}` : tpl.notes!));
  }

  function addLine(l: RxLine = EMPTY) {
    setLines((prev) => [...prev.filter((x) => x.medicineName.trim()), { ...l, instructions: l.instructions ?? "" }]);
  }

  function setLine(i: number, patch: Partial<RxLine>) {
    setLines((prev) => prev.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  }

  function addAdvice(a: string) {
    setRxNotes((n) => (n.includes(a) ? n : n ? `${n}\n${a}` : a));
  }

  return (
    <div className="flex flex-col gap-4">
      {confirmDialog}
      {/* Header */}
      <header className="uv-panel flex flex-col gap-3 p-4 print:hidden sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {ws.tokenNumber != null ? (
              <span className="rounded-lg bg-brand-soft px-2 py-0.5 text-sm font-semibold text-brand">#{ws.tokenNumber}</span>
            ) : null}
            <h1 className="truncate font-heading text-2xl font-semibold tracking-tight">{ws.patient.name}</h1>
            <StatusBadge status={ws.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            {[
              ws.patient.age != null ? `${ws.patient.age} yrs` : null,
              ws.patient.bookedBy ? `booked by ${ws.patient.bookedBy}` : null,
              `${fmtDate(ws.startsAt)}, ${fmtTime(ws.startsAt)}`,
              ws.place,
              ws.modality === "TELEMEDICINE" ? "Video" : null,
              ws.modality === "HOME_VISIT" ? "Home visit" : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {ws.status === "CONFIRMED" ? (
            <button type="button" className="uv-btn-secondary h-10" disabled={!!busy} onClick={() => void queueAction("check_in")}>
              Check in
            </button>
          ) : null}
          {ws.status === "CHECKED_IN" || ws.status === "CONFIRMED" ? (
            <button type="button" className="uv-btn-primary h-10" disabled={!!busy} onClick={() => void queueAction("start_consult")}>
              <Play className="size-4" aria-hidden />
              Start consult
            </button>
          ) : null}
          {ws.status === "IN_CONSULTATION" ? (
            <button type="button" className="uv-btn-primary h-10" disabled={!!busy} onClick={() => void queueAction("complete")}>
              <CheckCircle2 className="size-4" aria-hidden />
              Complete visit
            </button>
          ) : null}
          <button type="button" className="uv-btn-ghost h-10" onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden />
            Print
          </button>
        </div>
      </header>

      {flash ? (
        <p className="db-pop-in fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-foreground px-4 py-2 text-sm font-medium text-background shadow-lg print:hidden">
          {flash}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="flex items-center justify-between gap-2 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive print:hidden">
          {error}
          <button type="button" onClick={() => setError(null)} aria-label="Dismiss">
            <X className="size-4" />
          </button>
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] print:block">
        {/* Left: context */}
        <aside className="flex flex-col gap-3 print:hidden">
          <section className="uv-panel flex flex-col gap-2 p-3.5">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold">
              <ClipboardList className="size-4 text-brand" aria-hidden />
              Pre-visit check-in
            </h2>
            {ws.intake ? (
              <dl className="flex flex-col gap-1.5 text-sm">
                {ws.intake.symptoms ? (
                  <div>
                    <dt className="text-xs text-muted-foreground">
                      Complaint{ws.intake.sinceWhen ? ` · ${SINCE[ws.intake.sinceWhen] ?? ws.intake.sinceWhen}` : ""}
                    </dt>
                    <dd className="whitespace-pre-line">{ws.intake.symptoms}</dd>
                  </div>
                ) : null}
                {ws.intake.allergies ? (
                  <div className="rounded-lg bg-warning-soft px-2 py-1 text-foreground dark:bg-amber-500/10 dark:text-amber-200">
                    <dt className="text-xs font-medium">Allergies</dt>
                    <dd>{ws.intake.allergies}</dd>
                  </div>
                ) : null}
                {ws.intake.currentMedicines ? (
                  <div>
                    <dt className="text-xs text-muted-foreground">Current medicines</dt>
                    <dd>{ws.intake.currentMedicines}</dd>
                  </div>
                ) : null}
                {ws.intake.notes ? (
                  <div>
                    <dt className="text-xs text-muted-foreground">Notes</dt>
                    <dd>{ws.intake.notes}</dd>
                  </div>
                ) : null}
              </dl>
            ) : (
              <p className="text-xs text-muted-foreground">The patient hasn&apos;t filled the check-in.</p>
            )}
          </section>

          {patientVitals.length ? (
            <section className="uv-panel flex flex-col gap-2 p-3.5">
              <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold">
                <Activity className="size-4 text-brand" aria-hidden />
                Patient-logged vitals
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {patientVitals.map((v) => (
                  <span key={v.type} className="rounded-full bg-muted px-2.5 py-1 text-xs" title={fmtDate(v.takenAt)}>
                    <span className="text-muted-foreground">{v.type.toUpperCase()}</span>{" "}
                    <span className="font-medium tabular-nums">{v.text}</span>
                  </span>
                ))}
              </div>
            </section>
          ) : null}

          <section className="uv-panel flex flex-col gap-2 p-3.5">
            <div role="tablist" className="inline-flex w-fit rounded-full bg-muted/60 p-0.5 text-xs">
              {(
                [
                  ["history", `Past visits (${ws.history.length})`],
                  ["records", `Records (${ws.records.length})`],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={tab === k}
                  onClick={() => setTab(k)}
                  className={`h-7 rounded-full px-3 font-medium ${tab === k ? "bg-background shadow-sm" : "text-muted-foreground"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {tab === "history" ? (
              ws.history.length === 0 ? (
                <p className="text-xs text-muted-foreground">First visit with you.</p>
              ) : (
                <ul className="flex max-h-[26rem] flex-col gap-2 overflow-auto">
                  {ws.history.map((h) => (
                    <li key={h.id} className="rounded-xl border border-border p-2.5 text-xs">
                      <p className="inline-flex items-center gap-1 font-medium">
                        <History className="size-3 text-brand" aria-hidden />
                        {fmtDate(h.startsAt)}
                      </p>
                      {h.chiefComplaint ? <p className="mt-0.5">{h.chiefComplaint}</p> : null}
                      {h.assessment ? <p className="text-muted-foreground">Dx: {h.assessment}</p> : null}
                      {h.medicines.length ? (
                        <ul className="mt-1 list-inside list-disc text-muted-foreground">
                          {h.medicines.map((m, i) => (
                            <li key={i}>{m}</li>
                          ))}
                        </ul>
                      ) : null}
                      {h.medicines.length ? (
                        <button
                          type="button"
                          className="mt-1 text-[11px] font-medium text-brand"
                          onClick={() => {
                            setLines((prev) => [...prev.filter((x) => x.medicineName.trim()), ...h.items]);
                            setFlash("Medicines added to the prescription");
                          }}
                        >
                          Repeat medicines ↓
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )
            ) : ws.records.length === 0 ? (
              <p className="text-xs text-muted-foreground">No shared reports.</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {ws.records.map((r) => (
                  <li key={r.id}>
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2 rounded-lg px-1.5 py-1 text-xs hover:bg-muted"
                    >
                      <FileText className="size-3.5 shrink-0 text-brand" aria-hidden />
                      <span className="min-w-0 flex-1 truncate">{r.title}</span>
                      <span className="text-muted-foreground">{fmtDate(r.recordDate)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>

        {/* Right: notes + Rx */}
        <div className="flex flex-col gap-4">
          <section className="uv-panel flex flex-col gap-3 p-4 print:hidden">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold">Clinical notes</h2>
              <button type="button" className="uv-btn-secondary h-9" disabled={busy === "note"} onClick={() => void saveNote()}>
                {busy === "note" ? "Saving…" : "Save notes"}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {VITAL_FIELDS.map((f) => (
                <label key={f.key} className="flex flex-col gap-1 text-[11px] font-medium text-muted-foreground">
                  {f.label}
                  <input
                    className="uv-input h-9 px-2 text-sm text-foreground"
                    value={note.vitals[f.key] ?? ""}
                    placeholder={f.placeholder}
                    onChange={(e) => setNote((n) => ({ ...n, vitals: { ...n.vitals, [f.key]: e.target.value } }))}
                  />
                </label>
              ))}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  ["chiefComplaint", "Chief complaint"],
                  ["examination", "Examination"],
                  ["assessment", "Assessment / diagnosis"],
                  ["plan", "Plan"],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className="flex flex-col gap-1 text-xs font-medium">
                  {label}
                  <textarea
                    rows={2}
                    className="uv-input min-h-16 py-2 text-sm"
                    value={note[k]}
                    onChange={(e) => setNote((n) => ({ ...n, [k]: e.target.value }))}
                  />
                </label>
              ))}
            </div>
          </section>

          <section className="uv-panel flex flex-col gap-3 p-4 print:border-0 print:p-0 print:shadow-none">
            <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
              <h2 className="text-base font-semibold">Prescription</h2>
              <div className="flex flex-wrap items-center gap-2">
                {templates.length ? (
                  <select
                    className="uv-input h-9 w-auto text-sm"
                    value=""
                    onChange={(e) => {
                      const tpl = templates.find((t) => t.id === e.target.value);
                      if (tpl) applyTemplate(tpl);
                    }}
                    aria-label="Apply template"
                  >
                    <option value="">Apply template…</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.items.length})
                      </option>
                    ))}
                  </select>
                ) : null}
                <button type="button" className="uv-btn-ghost h-9" onClick={() => void saveTemplate()}>
                  <BookmarkPlus className="size-4" aria-hidden />
                  Save as template
                </button>
              </div>
            </div>

            {favourites.length ? (
              <div className="flex flex-wrap items-center gap-1.5 print:hidden">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                  <Star className="size-3 text-warning" aria-hidden />
                  Your usual
                </span>
                {favourites.map((f) => (
                  <button
                    key={`${f.medicineName}-${f.dosage}`}
                    type="button"
                    onClick={() => addLine(f)}
                    className="h-7 rounded-full border border-border px-2.5 text-xs hover:border-brand hover:text-brand"
                    title={`${f.dosage} · ${f.frequency} · ${f.duration}`}
                  >
                    + {f.medicineName}
                  </button>
                ))}
              </div>
            ) : null}

            {/* Print header */}
            <div className="hidden print:block">
              <p className="text-lg font-semibold">{ws.patient.name}</p>
              <p className="text-sm">
                {[ws.patient.age != null ? `${ws.patient.age} yrs` : null, fmtDate(ws.startsAt)].filter(Boolean).join(" · ")}
              </p>
              {note.assessment ? <p className="mt-2 text-sm">Diagnosis: {note.assessment}</p> : null}
              <p className="mt-3 text-2xl font-semibold">℞</p>
            </div>

            <ol className="flex flex-col gap-2">
              {lines.map((l, i) => (
                <li key={i} className="grid grid-cols-2 gap-1.5 rounded-xl border border-border p-2 sm:grid-cols-[2fr_1fr_1fr_1fr_auto] print:border-0 print:p-0">
                  <input
                    className="uv-input col-span-2 h-9 text-sm font-medium sm:col-span-1"
                    placeholder={`Medicine ${i + 1}`}
                    aria-label={`Medicine ${i + 1} name`}
                    value={l.medicineName}
                    list="rx-favourites"
                    onChange={(e) => {
                      const v = e.target.value;
                      const fav = favourites.find((f) => f.medicineName === v);
                      setLine(i, fav && !l.dosage ? { ...fav, instructions: fav.instructions ?? "" } : { medicineName: v });
                    }}
                  />
                  <input className="uv-input h-9 text-sm" placeholder="Dose" aria-label={`Medicine ${i + 1} dose`} value={l.dosage} onChange={(e) => setLine(i, { dosage: e.target.value })} />
                  <select className="uv-input h-9 text-sm" aria-label={`Medicine ${i + 1} frequency`} value={l.frequency} onChange={(e) => setLine(i, { frequency: e.target.value })}>
                    {[...new Set([l.frequency, ...FREQ])].filter(Boolean).map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                  <select className="uv-input h-9 text-sm" aria-label={`Medicine ${i + 1} duration`} value={l.duration} onChange={(e) => setLine(i, { duration: e.target.value })}>
                    {[...new Set([l.duration, ...DUR])].filter(Boolean).map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive print:hidden"
                    onClick={() => setLines((prev) => (prev.length > 1 ? prev.filter((_, j) => j !== i) : [{ ...EMPTY }]))}
                    aria-label="Remove line"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                  <input
                    className="uv-input col-span-2 h-8 text-xs sm:col-span-4"
                    placeholder="Instructions (e.g. after food)"
                    aria-label={`Medicine ${i + 1} instructions`}
                    value={l.instructions ?? ""}
                    onChange={(e) => setLine(i, { instructions: e.target.value })}
                  />
                </li>
              ))}
            </ol>
            <datalist id="rx-favourites">
              {favourites.map((f) => (
                <option key={f.medicineName} value={f.medicineName} />
              ))}
            </datalist>
            <button type="button" className="inline-flex h-8 w-fit items-center gap-1 text-sm font-medium text-brand print:hidden" onClick={() => addLine()}>
              <Plus className="size-4" aria-hidden />
              Add medicine
            </button>

            <label className="flex flex-col gap-1 text-xs font-medium">
              Advice
              <textarea rows={3} className="uv-input min-h-20 py-2 text-sm" value={rxNotes} onChange={(e) => setRxNotes(e.target.value)} />
            </label>
            {advice.length ? (
              <div className="flex flex-wrap gap-1.5 print:hidden">
                <Sparkles className="size-3.5 text-brand" aria-hidden />
                {advice.map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => addAdvice(a)}
                    className={`h-7 rounded-full border px-2.5 text-xs ${
                      rxNotes.includes(a) ? "border-brand bg-brand-soft text-brand" : "border-border text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            ) : null}

            {templates.length ? (
              <details className="text-xs text-muted-foreground print:hidden">
                <summary className="cursor-pointer">Manage templates</summary>
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {templates.map((t) => (
                    <li key={t.id} className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1">
                      {t.name}
                      <button type="button" onClick={() => void removeTemplate(t.id)} aria-label={`Delete ${t.name}`}>
                        <X className="size-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}

            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3 print:hidden">
              <button
                type="button"
                className="uv-btn-primary h-10"
                disabled={!started || busy === "rx"}
                onClick={() => void saveRx()}
                title={started ? undefined : "Start the consult first"}
              >
                {busy === "rx" ? "Sending…" : ws.prescription ? "Update prescription" : "Send prescription"}
              </button>
              {!started ? <span className="text-xs text-muted-foreground">Start the consult to send the prescription.</span> : null}
              {ws.prescription ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-brand">
                  <CheckCircle2 className="size-3.5" aria-hidden />
                  Patient can see it in the app
                </span>
              ) : null}
            </div>
          </section>

          <section className="uv-panel flex flex-wrap items-center justify-between gap-3 p-4 print:hidden">
            <div>
              <h2 className="text-sm font-semibold">Follow-up</h2>
              <p className="text-xs text-muted-foreground">The patient gets a reminder a day before.</p>
            </div>
            <FollowUpPicker appointmentId={ws.id} current={ws.followUp?.dueDate ?? null} />
          </section>

          <Link href="/doctor/appointments" className="uv-btn-ghost h-10 w-fit print:hidden">
            Back to today&apos;s queue
          </Link>
        </div>
      </div>
    </div>
  );
}
