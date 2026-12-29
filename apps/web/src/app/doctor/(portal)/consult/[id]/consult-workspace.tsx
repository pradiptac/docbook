"use client";

import { CertificatePanel } from "@/components/prescriptions/certificate-panel";
import { HealthTrackingPanel } from "@/components/engagement/health-tracking-panel";
import { DictateButton, DictateLanguage, joinText } from "@/components/consult/dictate";
import { VisitBriefPanel } from "@/components/engagement/visit-brief";
import { ReferralPanel } from "@/components/engagement/referral-panel";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  BookmarkPlus,
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  MessageCircle,
  Download,
  FileText,
  History,
  Play,
  Plus,
  PenLine,
  Printer,
  Repeat,
  Sparkles,
  Star,
  Trash2,
  UserRoundCheck,
  X,
} from "lucide-react";
import { FollowUpPicker } from "@/components/engagement/follow-up-picker";
import { StatusBadge } from "@/components/ui/status-badge";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { formatDate, formatDateKey, formatIstDateTime } from "@/lib/format-ist";
import { MedicineInput } from "@/components/prescriptions/medicine-input";
import { RxSafetyPanel, type SafetyState } from "@/components/prescriptions/rx-safety-panel";
import { RX_FORMS, RX_TIMINGS, restrictedForOnline, suggestRxQuantity } from "@docbook/validation";
import { NoteTemplateBar } from "@/components/doctor-tools/note-template-bar";
import { HandoutPanel } from "@/components/handouts/handout-panel";
import { VoiceMessagePanel } from "@/components/consult/voice-message-panel";
import { ProcedurePanel } from "@/components/procedures/procedure-panel";
import { ExercisePanel } from "@/components/exercises/exercise-panel";
import { DietPanel } from "@/components/diet/diet-panel";
import { askConfirm, askText } from "@/components/ui/ask";

type RxLine = {
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string | null;
  genericName?: string | null;
  form?: string | null;
  route?: string | null;
  timing?: string | null;
  quantity?: string | null;
};
type RxState = {
  id: string;
  notes: string;
  diagnosis?: string;
  testsAdvised?: string;
  rxNumber?: string | null;
  verifyCode?: string | null;
  version?: number;
  signedAt?: string | null;
  items: RxLine[];
};
type Template = { id: string; name: string; notes: string | null; items: RxLine[] };
export type Workspace = {
  id: string;
  status: string;
  modality: string;
  startsAt: string;
  tokenNumber: number | null;
  doctorHasSignature?: boolean;
  place: string | null;
  patient: { name: string; bookedBy: string | null; relationship: string | null; age: number | null; phone: string | null };
  intake: {
    symptoms: string | null;
    sinceWhen: string | null;
    allergies: string | null;
    currentMedicines: string | null;
    notes: string | null;
  } | null;
  note: {
    chiefComplaint: string;
    examination: string;
    assessment: string;
    plan: string;
    vitals: Record<string, string>;
    byAssistant?: boolean;
  } | null;
  lastPrescription?: {
    appointmentId: string;
    date: string;
    rxNumber: string | null;
    diagnosis: string;
    advice: string;
    testsAdvised: string;
    items: RxLine[];
  } | null;
  prescription: RxState | null;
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
const FREQ = ["1-0-1", "1-0-0", "0-0-1", "1-1-1", "OD", "BD", "TDS", "SOS", "HS", "Once a week"];
const DUR = ["3 days", "5 days", "7 days", "10 days", "14 days", "1 month"];
const EMPTY: RxLine = {
  medicineName: "",
  dosage: "",
  frequency: "1-0-1",
  duration: "5 days",
  instructions: "",
  form: "Tablet",
  timing: "After food",
  genericName: "",
  quantity: "",
};

const fmtDate = (iso: string) => (iso.length === 10 ? formatDateKey(iso) : formatDate(iso));
const fmtTime = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }).format(
    new Date(iso),
  );

/** "+91 98300 12345" → "919830012345" for a wa.me link; null if not an Indian mobile. */
function waPhone(phone: string | null) {
  const d = (phone ?? "").replace(/\D/g, "");
  if (d.length === 10) return `91${d}`;
  if (d.length === 12 && d.startsWith("91")) return d;
  return null;
}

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
  const [diagnosis, setDiagnosis] = useState(initial.prescription?.diagnosis || initial.note?.assessment || "");
  const [tests, setTests] = useState(initial.prescription?.testsAdvised ?? "");
  const [templates, setTemplates] = useState<Template[]>([]);
  const [favourites, setFavourites] = useState<RxLine[]>([]);
  const [advice, setAdvice] = useState<string[]>([]);
  const [flash, setFlash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [safety, setSafety] = useState<SafetyState | null>(null);
  // How this prescription was started, for the prescription reports.
  const [startedFrom, setStartedFrom] = useState<{ from: "template" | "repeat"; templateId: string | null } | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  const started = ws.status === "IN_CONSULTATION" || ws.status === "COMPLETED";
  const filled = lines.filter((l) => l.medicineName.trim());
  const blockedOnline = ws.modality === "TELEMEDICINE" ? restrictedForOnline(filled) : [];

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

  async function saveRx(acknowledged = false) {
    const stops = safety?.warnings.filter((w) => w.level === "stop") ?? [];
    if (stops.length && !acknowledged) {
      const ok = await confirm({
        title: stops.length === 1 ? "1 safety warning" : `${stops.length} safety warnings`,
        description: (
          <span className="flex flex-col gap-1.5">
            {stops.map((w) => (
              <span key={w.title} className="flex items-start gap-1.5">
                <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-destructive" aria-hidden />
                <span>
                  <strong className="font-medium text-foreground">{w.title}.</strong> {w.detail}
                </span>
              </span>
            ))}
            <span>Sign anyway only if you have checked these. The override is recorded.</span>
          </span>
        ),
        confirmLabel: "Sign anyway",
        cancelLabel: "Go back and change",
        destructive: true,
      });
      if (!ok) return;
      acknowledged = true;
    }
    setBusy("rx");
    setError(null);
    // Complaints and vitals print from the visit note, so save it first.
    const vitalsJson = Object.fromEntries(Object.entries(note.vitals).filter(([, v]) => String(v).trim()));
    await fetch(`/api/v1/appointments/${ws.id}/visit-note`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...note, vitalsJson }),
    }).catch(() => null);
    const res = await fetch(`/api/v1/me/consult/${ws.id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        items: filled,
        notes: rxNotes,
        diagnosis,
        testsAdvised: tests,
        complaints: note.chiefComplaint,
        acknowledgeSafety: acknowledged,
        startedFrom: startedFrom?.from ?? "blank",
        templateId: startedFrom?.templateId ?? null,
      }),
    }).catch(() => null);
    setBusy(null);
    if (res?.status === 409 && !acknowledged) {
      const j = (await res.clone().json().catch(() => null)) as { code?: string } | null;
      // The server found a warning this screen had not shown yet: show it and ask.
      if (j?.code === "RX_SAFETY_CHECK") {
        const fresh = await fetch(`/api/v1/me/consult/${ws.id}/safety`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ items: filled }),
        })
          .then((r) => (r.ok ? (r.json() as Promise<SafetyState>) : null))
          .catch(() => null);
        if (fresh?.warnings.some((w) => w.level === "stop")) {
          setSafety(fresh);
          return void saveRx(false);
        }
      }
    }
    if (!res?.ok) return setError(await errorText(res, "Could not sign the prescription."));
    const j = (await res.json()) as { id: string; rxNumber: string; version: number; verifyCode: string };
    setWs((w) => ({
      ...w,
      prescription: {
        id: j.id,
        notes: rxNotes,
        diagnosis,
        testsAdvised: tests,
        items: lines,
        rxNumber: j.rxNumber,
        verifyCode: j.verifyCode,
        version: j.version,
        signedAt: new Date().toISOString(),
      },
    }));
    setFlash(j.version > 1 ? `Signed version ${j.version} and sent to the patient` : "Signed and sent to the patient");
  }

  async function saveTemplate() {
    const name = await askText("Name this template (e.g. Viral fever adult)");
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
    setStartedFrom((cur) => cur ?? { from: "template", templateId: tpl.id });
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

  async function repeatLast() {
    setStartedFrom((cur) => cur ?? { from: "repeat", templateId: null });
    const last = ws.lastPrescription;
    if (!last) return;
    const hasLines = lines.some((l) => l.medicineName.trim());
    if (hasLines && !(await askConfirm("Replace the medicines you have written with the last prescription?", { confirmLabel: "Replace" }))) return;
    setLines(last.items.map((it) => ({ ...EMPTY, ...it, quantity: "" })));
    if (!diagnosis.trim() && last.diagnosis) setDiagnosis(last.diagnosis);
    if (!rxNotes.trim() && last.advice) setRxNotes(last.advice);
    if (!tests.trim() && last.testsAdvised) setTests(last.testsAdvised);
    setFlash("Copied the last prescription. Check doses and days before signing.");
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

      <VisitBriefPanel appointmentId={ws.id} />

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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex flex-wrap items-center gap-2 text-base font-semibold">
                Clinical notes
                {ws.note?.byAssistant ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-hue-sky-soft px-2 py-0.5 text-[11px] font-medium text-hue-sky">
                    <UserRoundCheck className="size-3" aria-hidden />
                    Vitals by your assistant
                  </span>
                ) : null}
              </h2>
              <DictateLanguage className="ml-auto" />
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
            <NoteTemplateBar
              note={note}
              onApply={(next) => {
                setNote((n) => ({ ...n, ...next }));
                if (!diagnosis.trim() && next.assessment.trim()) setDiagnosis(next.assessment);
              }}
            />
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
                  <span className="relative">
                    <textarea
                      rows={2}
                      aria-label={label}
                      className="uv-input min-h-16 w-full py-2 pr-10 text-sm"
                      value={note[k]}
                      onChange={(e) => setNote((n) => ({ ...n, [k]: e.target.value }))}
                    />
                    <DictateButton
                      className="absolute right-1.5 bottom-2.5"
                      label={label}
                      onText={(w) => setNote((n) => ({ ...n, [k]: joinText(n[k], w) }))}
                    />
                  </span>
                </label>
              ))}
            </div>
          </section>

          <section className="uv-panel flex flex-wrap items-center justify-between gap-3 p-4 print:hidden">
            <div>
              <h2 className="text-sm font-semibold">Follow-up</h2>
              <p className="text-xs text-muted-foreground">The patient gets a reminder a day before. Set it before signing to print it on the prescription.</p>
            </div>
            <FollowUpPicker appointmentId={ws.id} current={ws.followUp?.dueDate ?? null} />
          </section>

          <HealthTrackingPanel appointmentId={ws.id} enabled={started} />

          <ReferralPanel appointmentId={ws.id} enabled={started || ws.status === "CHECKED_IN"} />

          <CertificatePanel appointmentId={ws.id} enabled={started} diagnosis={diagnosis} />

          <HandoutPanel appointmentId={ws.id} enabled={started} diagnosis={diagnosis} />

          <VoiceMessagePanel appointmentId={ws.id} enabled={started} />
          <ProcedurePanel appointmentId={ws.id} enabled={started} />
          <ExercisePanel appointmentId={ws.id} enabled={started} />
          <DietPanel appointmentId={ws.id} enabled={started} />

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

            {ws.lastPrescription ? (
              <div className="flex flex-wrap items-center gap-3 rounded-xl bg-hue-lavender-soft/60 px-3 py-2 print:hidden">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-background/70 text-hue-lavender">
                  <History className="size-4" aria-hidden />
                </span>
                <span className="flex min-w-0 flex-1 flex-col text-xs">
                  <span className="font-medium text-foreground">Last prescription for this patient</span>
                  <span className="truncate text-muted-foreground">
                    {fmtDate(ws.lastPrescription.date)}
                    {ws.lastPrescription.rxNumber ? ` · ${ws.lastPrescription.rxNumber}` : ""} ·{" "}
                    {ws.lastPrescription.items.map((it) => it.medicineName).join(", ")}
                  </span>
                </span>
                <button type="button" className="uv-btn-secondary h-8 text-xs" onClick={repeatLast}>
                  <Repeat className="size-3.5" aria-hidden />
                  Repeat and edit
                </button>
              </div>
            ) : null}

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

            <label className="flex flex-col gap-1 text-xs font-medium print:hidden">
              Diagnosis
              <span className="relative">
                <input
                  aria-label="Diagnosis"
                  className="uv-input h-9 w-full pr-10 text-sm"
                  value={diagnosis}
                  placeholder="Provisional diagnosis, printed on the prescription"
                  onChange={(e) => setDiagnosis(e.target.value)}
                />
                <DictateButton className="absolute right-1 top-1" label="diagnosis" onText={(w) => setDiagnosis((d) => joinText(d, w))} />
              </span>
            </label>

            <ol className="flex flex-col gap-2">
              {lines.map((l, i) => {
                const autoQty = suggestRxQuantity({ frequency: l.frequency, duration: l.duration, form: l.form });
                return (
                  <li key={i} className="flex flex-col gap-1.5 rounded-xl border border-border p-2 print:border-0 print:p-0">
                    <div className="grid grid-cols-[7.5rem_1fr_auto] gap-1.5 sm:grid-cols-[7.5rem_2fr_1fr_auto]">
                      <select className="uv-input h-9 text-sm" aria-label={`Medicine ${i + 1} form`} value={l.form ?? ""} onChange={(e) => setLine(i, { form: e.target.value })}>
                        <option value="">Form</option>
                        {[...new Set([l.form, ...RX_FORMS])].filter(Boolean).map((f) => (
                          <option key={f!}>{f}</option>
                        ))}
                      </select>
                      <MedicineInput
                        index={i}
                        value={l.medicineName}
                        onChange={(v) => setLine(i, { medicineName: v })}
                        onPick={(m) =>
                          setLine(i, {
                            medicineName: m.medicineName,
                            genericName: m.genericName ?? "",
                            dosage: m.dosage,
                            form: m.form ?? l.form,
                            frequency: m.frequency,
                            duration: m.duration,
                            timing: m.timing ?? "",
                            instructions: m.instructions ?? l.instructions ?? "",
                            quantity: "",
                          })
                        }
                      />
                      <input className="uv-input col-span-2 h-9 text-sm sm:col-span-1" placeholder="Strength, e.g. 500 mg" aria-label={`Medicine ${i + 1} strength`} value={l.dosage} onChange={(e) => setLine(i, { dosage: e.target.value })} />
                      <button
                        type="button"
                        className="col-start-3 row-start-1 grid size-9 place-items-center justify-self-end rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive print:hidden sm:col-start-4"
                        onClick={() => setLines((prev) => (prev.length > 1 ? prev.filter((_, j) => j !== i) : [{ ...EMPTY }]))}
                        aria-label="Remove line"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-[1fr_5.75rem_9.75rem]">
                      <input className="uv-input col-span-2 h-9 text-sm sm:col-span-1" placeholder="Generic name (optional)" aria-label={`Medicine ${i + 1} generic name`} value={l.genericName ?? ""} onChange={(e) => setLine(i, { genericName: e.target.value })} />
                      <select className="uv-input h-9 text-sm" aria-label={`Medicine ${i + 1} dose`} title="Morning-noon-night" value={l.frequency} onChange={(e) => setLine(i, { frequency: e.target.value })}>
                        {[...new Set([l.frequency, ...FREQ])].filter(Boolean).map((f) => (
                          <option key={f}>{f}</option>
                        ))}
                      </select>
                      <select className="uv-input h-9 text-sm" aria-label={`Medicine ${i + 1} when`} value={l.timing ?? ""} onChange={(e) => setLine(i, { timing: e.target.value })}>
                        <option value="">When</option>
                        {[...new Set([l.timing, ...RX_TIMINGS])].filter(Boolean).map((t) => (
                          <option key={t!}>{t}</option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-[6.75rem_8rem_1fr]">
                      <select className="uv-input h-9 text-sm" aria-label={`Medicine ${i + 1} duration`} value={l.duration} onChange={(e) => setLine(i, { duration: e.target.value })}>
                        {[...new Set([l.duration, ...DUR])].filter(Boolean).map((d) => (
                          <option key={d}>{d}</option>
                        ))}
                      </select>
                      <input
                        className="uv-input h-9 text-sm"
                        placeholder={autoQty ?? "Quantity"}
                        title={autoQty ? `Leave empty to print ${autoQty}` : undefined}
                        aria-label={`Medicine ${i + 1} quantity`}
                        value={l.quantity ?? ""}
                        onChange={(e) => setLine(i, { quantity: e.target.value })}
                      />
                      <input
                        className="uv-input col-span-2 h-9 text-sm sm:col-span-1"
                        placeholder="Instructions (e.g. only if fever is above 100 °F)"
                        aria-label={`Medicine ${i + 1} instructions`}
                        value={l.instructions ?? ""}
                        onChange={(e) => setLine(i, { instructions: e.target.value })}
                      />
                    </div>
                  </li>
                );
              })}
            </ol>
            <button type="button" className="inline-flex h-8 w-fit items-center gap-1 text-sm font-medium text-brand print:hidden" onClick={() => addLine()}>
              <Plus className="size-4" aria-hidden />
              Add medicine
            </button>

            {blockedOnline.length ? (
              <div role="alert" className="flex items-start gap-3 rounded-xl border border-hue-amber/30 bg-hue-amber-soft p-3 text-sm">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-background/70 text-hue-amber">
                  <CircleAlert className="size-4" aria-hidden />
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="font-medium">Not allowed on an online consultation</span>
                  <span className="text-muted-foreground">
                    {blockedOnline.join(", ")}: the Telemedicine Practice Guidelines don&apos;t allow narcotic or Schedule X
                    medicines online. Remove it, or ask the patient to visit in person.
                  </span>
                </span>
              </div>
            ) : null}

            <label className="flex flex-col gap-1 text-xs font-medium">
              Tests advised
              <span className="relative">
                <textarea rows={2} aria-label="Tests advised" className="uv-input min-h-14 w-full py-2 pr-10 text-sm" placeholder="One per line, e.g. CBC" value={tests} onChange={(e) => setTests(e.target.value)} />
                <DictateButton className="absolute right-1.5 bottom-2.5 print:hidden" label="tests advised" onText={(w) => setTests((t) => (t.trim() ? `${t.replace(/\s+$/, "")}\n${w.trim()}` : w.trim()))} />
              </span>
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium">
              Advice
              <span className="relative">
                <textarea rows={3} aria-label="Advice" className="uv-input min-h-20 w-full py-2 pr-10 text-sm" value={rxNotes} onChange={(e) => setRxNotes(e.target.value)} />
                <DictateButton className="absolute right-1.5 bottom-2.5 print:hidden" label="advice" onText={(w) => setRxNotes((t) => joinText(t, w))} />
              </span>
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

            <RxSafetyPanel
              appointmentId={ws.id}
              lines={lines}
              weightHint={note.vitals.weight ?? ""}
              onResult={setSafety}
            />

            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3 print:hidden">
              <button
                type="button"
                className="uv-btn-primary h-10"
                disabled={!started || busy === "rx" || !filled.length || blockedOnline.length > 0}
                onClick={() => void saveRx()}
                title={started ? undefined : "Start the consult first"}
              >
                <PenLine className="size-4" aria-hidden />
                {busy === "rx" ? "Signing…" : ws.prescription?.version ? "Sign changes and send" : "Sign and send"}
              </button>
              {!started ? <span className="text-xs text-muted-foreground">Start the consult to sign the prescription.</span> : null}
              {ws.prescription ? (
                <>
                  <a href={`/api/v1/prescriptions/${ws.prescription.id}/pdf`} target="_blank" rel="noreferrer" className="uv-btn-secondary h-10">
                    <FileText className="size-4" aria-hidden />
                    Open PDF
                  </a>
                  <a href={`/api/v1/prescriptions/${ws.prescription.id}/pdf?download=1`} className="uv-btn-ghost h-10">
                    <Download className="size-4" aria-hidden />
                    Download
                  </a>
                  {ws.prescription.verifyCode && waPhone(ws.patient.phone) ? (
                    <button
                      type="button"
                      className="uv-btn-ghost h-10"
                      onClick={() => {
                        const rx = ws.prescription;
                        if (!rx?.verifyCode) return;
                        const msg = `Your prescription ${rx.rxNumber ?? ""} is ready. See your medicines and show this at the pharmacy: ${window.location.origin}/rx/${rx.verifyCode}`;
                        window.open(`https://wa.me/${waPhone(ws.patient.phone)}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
                      }}
                    >
                      <MessageCircle className="size-4 text-hue-mint" aria-hidden />
                      WhatsApp patient
                    </button>
                  ) : null}
                </>
              ) : null}
            </div>
            {ws.prescription?.rxNumber ? (
              <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground print:hidden">
                <CheckCircle2 className="size-3.5 text-brand" aria-hidden />
                <span className="font-medium text-foreground">{ws.prescription.rxNumber}</span>
                <span>
                  · version {ws.prescription.version}
                  {ws.prescription.signedAt ? ` · signed ${formatIstDateTime(ws.prescription.signedAt)}` : ""} · the patient can
                  see it in the app. Any change signs a new version and the old one shows as replaced.
                </span>
              </p>
            ) : null}
            {!ws.doctorHasSignature ? (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground print:hidden">
                <PenLine className="size-3.5 text-hue-lavender" aria-hidden />
                Your prescriptions print without a signature image.{" "}
                <Link href="/doctor/settings?section=prescriptions" className="font-medium text-brand underline-offset-2 hover:underline">
                  Add your signature
                </Link>
              </p>
            ) : null}
          </section>

          <Link href="/doctor/appointments" className="uv-btn-ghost h-10 w-fit print:hidden">
            Back to today&apos;s queue
          </Link>
        </div>
      </div>
    </div>
  );
}
