"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  MessageCircle,
  Mic,
  Paperclip,
  Pill,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Video,
  XCircle,
} from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { inr, istTime, istDate } from "./format";
import { ConsultStatusBadge } from "./status-badge";
import { QuickReplyPicker } from "@/components/doctor-tools/quick-reply-picker";

type Message = {
  id: string;
  kind: "text" | "file" | "system";
  fromDoctor: boolean;
  body: string | null;
  file: { name: string; contentType: string; sizeBytes: number; url: string } | null;
  read: boolean;
  at: string;
};

export type Room = {
  id: string;
  role: "patient" | "doctor" | "admin";
  status: "PENDING_PAYMENT" | "QUEUED" | "ACTIVE" | "COMPLETED" | "EXPIRED" | "CANCELLED";
  topic: string;
  speciality: { name: string; slug: string };
  symptoms: string | null;
  feePaise: number;
  patientName: string | null;
  forFamily: { name: string; relationship: string } | null;
  doctor: { slug: string; name: string; yearsExperience: number | null; photoUrl: string | null } | null;
  expiresAt: string | null;
  acceptedAt: string | null;
  endedAt: string | null;
  followUpUntil: string | null;
  followUpOpen: boolean;
  summary: string | null;
  appointmentId: string | null;
  call: { active: boolean } | null;
  prescription: {
    id: string;
    notes: string | null;
    items: { medicineName: string; dosage: string; frequency: string; duration: string; instructions: string | null }[];
  } | null;
  payment: { id: string; status: string; refundedPaise: number } | null;
  canWrite: boolean;
  writeReason: string | null;
  canCancel: boolean;
  canEnd: boolean;
  messages: Message[];
};

const FREQUENCIES = ["Once a day", "Twice a day", "Three times a day", "At bedtime", "When needed"];
const DURATIONS = ["3 days", "5 days", "7 days", "10 days", "14 days", "1 month"];

/** Patient and doctor consult room: chat with attachments, calls, end with prescription. Polls every 4 s. */
export function ConsultRoom({ consultId, initial }: { consultId: string; initial: Room }) {
  const t = useT();
  const [room, setRoom] = useState<Room>(initial);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<null | "send" | "file" | "call" | "cancel" | "end">(null);
  const [error, setError] = useState<string | null>(null);
  const [ending, setEnding] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const isDoctor = room.role === "doctor";

  const load = useCallback(async () => {
    const res = await fetch(`/api/v1/consults/${consultId}`, { cache: "no-store" }).catch(() => null);
    if (res?.ok) setRoom((await res.json()) as Room);
  }, [consultId]);

  const open = room.status === "PENDING_PAYMENT" || room.status === "QUEUED" || room.status === "ACTIVE" || room.followUpOpen;
  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 4000);
    return () => window.clearInterval(id);
  }, [open, load]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [room.messages.length]);

  async function act(kind: NonNullable<typeof busy>, path: string, init?: RequestInit) {
    setBusy(kind);
    setError(null);
    const res = await fetch(`/api/v1/consults/${consultId}${path}`, { method: "POST", ...init }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    setBusy(null);
    if (!res?.ok) {
      setError(body?.message ?? t("consult.sendFailed"));
      return null;
    }
    return body as Record<string, unknown>;
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const ok = await act("send", "/messages", {
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body: text }),
    });
    if (ok) {
      setText("");
      await load();
    }
  }

  async function upload(file: File) {
    const fd = new FormData();
    fd.append("file", file);
    const ok = await act("file", "/attachments", { body: fd });
    if (fileRef.current) fileRef.current.value = "";
    if (ok) await load();
  }

  async function startCall(mode: "audio" | "video") {
    const r = await act("call", "/call", { headers: { "content-type": "application/json" }, body: JSON.stringify({ mode }) });
    if (r?.joinUrl) window.open(String(r.joinUrl), "_blank", "noopener");
    await load();
  }

  async function joinAsPatient() {
    if (!room.appointmentId) return;
    setBusy("call");
    const res = await fetch(`/api/v1/appointments/${encodeURIComponent(room.appointmentId)}/video/join`, { method: "POST" }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    setBusy(null);
    if (body?.videoJoinUrl) window.open(String(body.videoJoinUrl), "_blank", "noopener");
    else setError(body?.message ?? t("consult.sendFailed"));
  }

  async function cancel() {
    if (await act("cancel", "/cancel")) await load();
  }

  const name = (m: Message) =>
    m.fromDoctor === isDoctor ? t("consult.you") : m.fromDoctor ? (room.doctor?.name ?? "Doctor") : (room.patientName ?? "Patient");

  return (
    <div className="flex flex-col gap-4">
      <header className="uv-panel flex flex-wrap items-center gap-3 p-4">
        {room.doctor && !isDoctor ? (
          room.doctor.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={room.doctor.photoUrl} alt="" className="size-12 rounded-full object-cover" />
          ) : (
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-brand-soft text-lg font-semibold text-brand-ink">
              {room.doctor.name.replace(/^Dr\.?\s*/i, "").charAt(0)}
            </span>
          )
        ) : (
          <span className="inline-flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand-ink">
            <MessageCircle className="size-5" aria-hidden />
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h1 className="truncate text-lg font-semibold">
            {isDoctor || room.role === "admin"
              ? `${room.patientName ?? "Patient"}${room.forFamily ? ` (${room.forFamily.relationship.toLowerCase()})` : ""}`
              : room.doctor
                ? t("consult.withDoctor", { name: room.doctor.name })
                : room.topic}
          </h1>
          <p className="text-xs text-muted-foreground">
            {room.topic} · {room.speciality.name} · {inr(room.feePaise)}
          </p>
        </div>
        <ConsultStatusBadge status={room.status} free={room.feePaise === 0} />
        {room.status === "ACTIVE" && isDoctor ? (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void startCall("audio")} disabled={busy !== null} className="uv-btn-secondary h-9 gap-1.5 px-3 text-sm">
              <Mic className="size-4" aria-hidden />
              {t("consult.dAudio")}
            </button>
            <button type="button" onClick={() => void startCall("video")} disabled={busy !== null} className="uv-btn-secondary h-9 gap-1.5 px-3 text-sm">
              <Video className="size-4" aria-hidden />
              {t("consult.dVideo")}
            </button>
            <button type="button" onClick={() => setEnding((v) => !v)} className="uv-btn-primary h-9 gap-1.5 px-3 text-sm">
              <CheckCircle2 className="size-4" aria-hidden />
              {t("consult.dEnd")}
            </button>
          </div>
        ) : null}
        {room.status === "ACTIVE" && room.role === "patient" && room.call?.active ? (
          <button type="button" onClick={() => void joinAsPatient()} disabled={busy !== null} className="uv-btn-primary h-9 gap-1.5 px-3 text-sm">
            <Video className="size-4" aria-hidden />
            {t("consult.joinCall")}
          </button>
        ) : null}
      </header>

      {ending && room.canEnd ? <EndForm consultId={consultId} onDone={() => { setEnding(false); void load(); }} /> : null}

      <StateBanner room={room} busy={busy} onCancel={() => void cancel()} />

      <section className="uv-panel flex flex-col gap-3 p-4" aria-label="Chat">
        {room.symptoms ? (
          <div className="rounded-xl bg-brand-soft/60 px-3 py-2 text-sm">
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-brand-ink">{t("consult.dPatientAdded")}</span>
            {room.symptoms}
          </div>
        ) : null}
        <div className="flex max-h-[55vh] min-h-40 flex-col gap-2 overflow-y-auto pr-1" aria-live="polite">
          {room.messages.map((m) =>
            m.kind === "system" ? (
              <p key={m.id} className="mx-auto max-w-[90%] rounded-full bg-muted px-3 py-1 text-center text-[11px] text-muted-foreground">
                {m.body}
              </p>
            ) : (
              <div key={m.id} className={`flex flex-col gap-0.5 ${m.fromDoctor === isDoctor ? "items-end" : "items-start"}`}>
                <div
                  className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl text-sm ${
                    m.file?.contentType.startsWith("image/")
                      ? "overflow-hidden border border-border p-1"
                      : `px-3 py-2 ${m.fromDoctor === isDoctor ? "rounded-br-md bg-brand text-on-brand" : "rounded-bl-md bg-muted"}`
                  }`}
                >
                  {m.file ? <Attachment file={m.file} /> : m.body}
                </div>
                <span className="px-1 text-[10px] text-muted-foreground">
                  {name(m)} · {istTime(m.at)}
                </span>
              </div>
            ),
          )}
          <div ref={end} />
        </div>

        {room.canWrite ? (
          <form onSubmit={(e) => void send(e)} className="flex items-end gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              className="sr-only"
              id={`consult-file-${consultId}`}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void upload(f);
              }}
            />
            <label
              htmlFor={`consult-file-${consultId}`}
              title={t("consult.attach")}
              className="uv-btn-secondary inline-flex size-10 shrink-0 cursor-pointer items-center justify-center p-0"
            >
              {busy === "file" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Paperclip className="size-4" aria-hidden />}
              <span className="sr-only">{busy === "file" ? t("consult.uploading") : t("consult.attach")}</span>
            </label>
            {isDoctor ? (
              <QuickReplyPicker
                size="md"
                patientName={room.patientName}
                doctorName={room.doctor?.name}
                onPick={(r) => setText((cur) => (cur.trim() ? `${cur.trimEnd()}\n${r}` : r))}
              />
            ) : null}
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              maxLength={2000}
              rows={1}
              placeholder={t("consult.typeMessage")}
              aria-label={t("consult.typeMessage")}
              className="uv-input min-h-10 flex-1 resize-none py-2"
            />
            <button type="submit" disabled={busy !== null || !text.trim()} className="uv-btn-primary h-10 shrink-0 gap-1.5 px-4 text-sm disabled:opacity-50">
              <Send className="size-4" aria-hidden />
              <span className="hidden sm:inline">{t("consult.send")}</span>
            </button>
          </form>
        ) : null}
        {error ? (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        ) : null}
      </section>

      {room.status === "COMPLETED" ? <Outcome room={room} /> : null}
    </div>
  );
}

function Attachment({ file }: { file: NonNullable<Message["file"]> }) {
  if (file.contentType.startsWith("image/")) {
    return (
      <a href={file.url} target="_blank" rel="noopener noreferrer" className="block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={file.url} alt={file.name} className="max-h-56 min-h-16 min-w-16 max-w-full rounded-xl object-cover" loading="lazy" />
      </a>
    );
  }
  return (
    <a href={file.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 underline-offset-4 hover:underline">
      <FileText className="size-4 shrink-0" aria-hidden />
      <span className="truncate">{file.name}</span>
      <span className="text-[10px] opacity-75">{Math.max(1, Math.round(file.sizeBytes / 1024))} KB</span>
    </a>
  );
}

function StateBanner({ room, busy, onCancel }: { room: Room; busy: string | null; onCancel: () => void }) {
  const t = useT();
  // A free consult has nothing to refund, so it must not promise one.
  const free = room.feePaise === 0;
  if (room.status === "PENDING_PAYMENT" && room.role === "patient") {
    return (
      <div className="uv-panel flex flex-wrap items-center gap-3 p-4">
        <Clock className="size-5 text-brand" aria-hidden />
        <p className="flex-1 text-sm">{t("consult.pendingPayment")}</p>
        {room.payment ? (
          <Link href={`/pay/${room.payment.id}`} className="uv-btn-primary h-9 px-4 text-sm">
            {t("consult.completePayment")}
          </Link>
        ) : null}
        {room.canCancel ? (
          <button type="button" onClick={onCancel} disabled={busy !== null} className="uv-btn-ghost h-9 px-3 text-sm">
            {t("consult.cancel")}
          </button>
        ) : null}
      </div>
    );
  }
  if (room.status === "QUEUED") {
    return (
      <div className="uv-panel flex flex-col gap-3 overflow-hidden p-5 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="relative inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-ink">
            <span className="absolute inset-0 animate-ping rounded-full bg-brand/20 motion-reduce:hidden" aria-hidden />
            <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden />
          </span>
          <div className="flex flex-1 flex-col gap-1">
            <p className="font-semibold">{t("consult.waitingTitle")}</p>
            <p className="text-sm text-muted-foreground">{t("consult.waitingBody", { speciality: room.speciality.name })}</p>
            {room.expiresAt ? (
              <p className="inline-flex items-center gap-1.5 text-xs text-brand">
                <ShieldCheck className="size-3.5" aria-hidden />
                {t(free ? "consult.closesBy" : "consult.refundBy", { time: istTime(room.expiresAt) })}
              </p>
            ) : null}
          </div>
        </div>
        {room.canCancel ? (
          <button type="button" onClick={onCancel} disabled={busy !== null} className="uv-btn-secondary h-9 px-4 text-sm">
            {t(free ? "consult.cancelFree" : "consult.cancel")}
          </button>
        ) : null}
      </div>
    );
  }
  if (room.status === "EXPIRED" || room.status === "CANCELLED") {
    const refunded = room.payment?.refundedPaise ?? 0;
    return (
      <div className="uv-panel flex flex-wrap items-center gap-3 p-5">
        <XCircle className="size-6 text-muted-foreground" aria-hidden />
        <div className="flex flex-1 flex-col gap-0.5">
          <p className="font-semibold">{room.status === "EXPIRED" ? t("consult.expiredTitle") : t("consult.cancelledTitle")}</p>
          {room.status === "EXPIRED" ? <p className="text-sm text-muted-foreground">{t(free ? "consult.expiredFree" : "consult.expiredBody")}</p> : null}
          {refunded > 0 ? <p className="text-xs text-brand">Refund of {inr(refunded)} started.</p> : null}
        </div>
        {room.role === "patient" ? (
          <Link href="/consult" className="uv-btn-primary h-9 px-4 text-sm">
            {t("consult.tryAgain")}
          </Link>
        ) : null}
      </div>
    );
  }
  if (room.status === "COMPLETED") {
    return (
      <p className="rounded-xl bg-muted/70 px-4 py-2.5 text-sm text-muted-foreground">
        {room.followUpOpen && room.followUpUntil
          ? t("consult.followUpOpen", { date: istDate(room.followUpUntil) })
          : t("consult.followUpClosed")}
        {room.role === "patient" && room.followUpOpen && room.doctor ? (
          <>
            {" · "}
            <Link href={`/doctor/${room.doctor.slug}`} className="font-medium text-brand underline-offset-4 hover:underline">
              {t("consult.bookFollowUp")}
            </Link>
          </>
        ) : null}
      </p>
    );
  }
  return null;
}

function Outcome({ room }: { room: Room }) {
  const t = useT();
  return (
    <section className="grid gap-4 md:grid-cols-2">
      {room.summary ? (
        <div className="uv-panel flex flex-col gap-2 p-4">
          <h2 className="text-sm font-semibold">{t("consult.summary")}</h2>
          <p className="whitespace-pre-wrap text-sm">{room.summary}</p>
          {room.role === "patient" ? (
            <Link href="/patient/health" className="inline-flex items-center gap-1 text-xs font-medium text-brand">
              <ShieldCheck className="size-3.5" aria-hidden />
              {t("consult.savedToRecord")}
            </Link>
          ) : null}
        </div>
      ) : null}
      {room.prescription ? (
        <div className="uv-panel flex flex-col gap-2 p-4">
          <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
            <Pill className="size-4 text-brand" aria-hidden />
            {t("consult.prescription")}
          </h2>
          <ul className="flex flex-col divide-y divide-border text-sm">
            {room.prescription.items.map((i, n) => (
              <li key={n} className="py-1.5">
                <span className="font-medium">{i.medicineName}</span> · {i.dosage} · {i.frequency} · {i.duration}
                {i.instructions ? <span className="block text-xs text-muted-foreground">{i.instructions}</span> : null}
              </li>
            ))}
          </ul>
          {room.prescription.notes ? <p className="text-xs text-muted-foreground">{room.prescription.notes}</p> : null}
          {room.role === "patient" ? (
            <Link href="/patient/prescriptions" className="text-xs font-medium text-brand">
              {t("consult.prescription")} →
            </Link>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

type Item = { medicineName: string; dosage: string; frequency: string; duration: string; instructions: string };

function EndForm({ consultId, onDone }: { consultId: string; onDone: () => void }) {
  const t = useT();
  const [summary, setSummary] = useState("");
  const [advice, setAdvice] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (i: number, k: keyof Item, v: string) => setItems((xs) => xs.map((x, n) => (n === i ? { ...x, [k]: v } : x)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/v1/consults/${consultId}/end`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        summary,
        advice: advice || undefined,
        items: items
          .filter((i) => i.medicineName.trim())
          .map((i) => ({ ...i, instructions: i.instructions || undefined })),
      }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    setBusy(false);
    if (!res?.ok) {
      setError(body?.message ?? "Could not end the consult.");
      return;
    }
    onDone();
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="uv-panel flex flex-col gap-3 p-4">
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("consult.dSummary")}
        <textarea required minLength={3} maxLength={2000} rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} className="uv-input py-2 font-normal" />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("consult.dAdvice")}
        <textarea maxLength={2000} rows={2} value={advice} onChange={(e) => setAdvice(e.target.value)} className="uv-input py-2 font-normal" />
      </label>
      {items.map((it, i) => (
        <div key={i} className="grid gap-2 rounded-xl border border-border p-2 sm:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
          <input aria-label="Medicine" placeholder="Medicine" required value={it.medicineName} onChange={(e) => set(i, "medicineName", e.target.value)} className="uv-input h-9" />
          <input aria-label="Dose" placeholder="Dose, e.g. 500 mg" required value={it.dosage} onChange={(e) => set(i, "dosage", e.target.value)} className="uv-input h-9" />
          <select aria-label="How often" value={it.frequency} onChange={(e) => set(i, "frequency", e.target.value)} className="uv-input h-9">
            {FREQUENCIES.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
          <select aria-label="For how long" value={it.duration} onChange={(e) => set(i, "duration", e.target.value)} className="uv-input h-9">
            {DURATIONS.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
          <button type="button" aria-label="Remove" onClick={() => setItems((xs) => xs.filter((_, n) => n !== i))} className="uv-btn-ghost h-9 px-2">
            <Trash2 className="size-4" aria-hidden />
          </button>
          <input aria-label="Instructions" placeholder="Instructions (optional), e.g. after food" value={it.instructions} onChange={(e) => set(i, "instructions", e.target.value)} className="uv-input h-9 sm:col-span-5" />
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setItems((xs) => [...xs, { medicineName: "", dosage: "", frequency: FREQUENCIES[1]!, duration: DURATIONS[1]!, instructions: "" }])}
          className="uv-btn-secondary h-9 gap-1.5 px-3 text-sm"
        >
          <Plus className="size-4" aria-hidden />
          {t("consult.dAddMedicine")}
        </button>
        <span className="flex-1" />
        <button type="submit" disabled={busy || summary.trim().length < 3} className="uv-btn-primary h-9 px-4 text-sm disabled:opacity-50">
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {t("consult.dEndAndSend")}
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </form>
  );
}
