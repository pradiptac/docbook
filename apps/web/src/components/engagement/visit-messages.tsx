"use client";

import { useEffect, useRef, useState } from "react";
import { MessagesSquare, Send } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { formatDate, formatDateTime } from "@/lib/format-ist";
import { QuickReplyPicker } from "@/components/doctor-tools/quick-reply-picker";

type Thread = {
  role: "patient" | "doctor";
  doctorName: string;
  patientName: string;
  enabled: boolean;
  hours: string | null;
  windowEndsAt: string;
  canWrite: boolean;
  reason: string | null;
  remaining: number;
  messages: { id: string; fromDoctor: boolean; body: string; at: string }[];
};

const stamp = (iso: string) => formatDateTime(iso);

/**
 * After-visit questions. Patients see it only when the doctor has turned
 * messages on; the doctor portal reuses it with `labels="doctor"`.
 */
export function VisitMessages({ appointmentId, labels = "patient" }: { appointmentId: string; labels?: "patient" | "doctor" }) {
  const t = useT();
  const [thread, setThread] = useState<Thread | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    fetch(`/api/v1/me/messages/${appointmentId}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && setThread(d))
      .catch(() => null);
    return () => {
      live = false;
    };
  }, [appointmentId]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [thread?.messages.length]);

  if (!thread) return null;
  const isDoctor = labels === "doctor";
  // Patients only see the box when the doctor takes messages, or there is history.
  if (!isDoctor && !thread.enabled && thread.messages.length === 0) return null;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/v1/me/messages/${appointmentId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body: text }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    setBusy(false);
    if (!res?.ok) {
      setError(body?.message ?? (isDoctor ? "Could not send." : t("engage.msgError")));
      return;
    }
    setThread(body);
    setText("");
  }

  const closedText = isDoctor
    ? thread.reason === "no_question"
      ? "The patient hasn't asked anything yet."
      : "This thread is closed."
    : thread.reason === "waiting"
      ? t("engage.msgWaiting")
      : thread.reason === "limit"
        ? t("engage.msgLimit")
        : t("engage.msgClosed");

  return (
    <section id="messages" className="uv-panel flex flex-col gap-3 p-4">
      <div className="flex flex-col gap-1">
        <h2 className="inline-flex items-center gap-2 text-base font-semibold">
          <MessagesSquare className="size-4 text-brand" aria-hidden />
          {isDoctor ? `Questions from ${thread.patientName}` : t("engage.msgTitle")}
        </h2>
        {!isDoctor ? <p className="text-xs text-muted-foreground">{t("engage.msgHint")}</p> : null}
        {!isDoctor && thread.hours ? (
          <p className="text-xs text-brand">{t("engage.msgReplyHours", { hours: thread.hours })}</p>
        ) : null}
      </div>

      {thread.messages.length ? (
        <div className="flex max-h-80 flex-col gap-2 overflow-y-auto pr-1">
          {thread.messages.map((m) => {
            const mine = isDoctor ? m.fromDoctor : !m.fromDoctor;
            return (
              <div key={m.id} className={`flex flex-col gap-0.5 ${mine ? "items-end" : "items-start"}`}>
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                    mine ? "rounded-br-md bg-brand text-on-brand" : "rounded-bl-md bg-muted"
                  }`}
                >
                  {m.body}
                </div>
                <span className="px-1 text-[10px] text-muted-foreground">
                  {m.fromDoctor ? (isDoctor ? "You" : thread.doctorName) : isDoctor ? thread.patientName : t("engage.msgYou")} · {stamp(m.at)}
                </span>
              </div>
            );
          })}
          <div ref={end} />
        </div>
      ) : null}

      {thread.canWrite ? (
        <form onSubmit={(e) => void send(e)} className="flex flex-col gap-2">
          <div className="flex items-end gap-2">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={1000}
              rows={2}
              placeholder={isDoctor ? "Write a reply…" : t("engage.msgPlaceholder")}
              aria-label={isDoctor ? "Reply" : t("engage.msgPlaceholder")}
              className="uv-input min-h-12 flex-1 py-2"
            />
            <button type="submit" disabled={busy || !text.trim()} className="uv-btn-primary h-10 gap-1.5 px-4 text-sm disabled:opacity-50">
              <Send className="size-4" aria-hidden />
              {isDoctor ? "Send" : t("engage.msgSend")}
            </button>
          </div>
          {isDoctor ? (
            <QuickReplyPicker
              patientName={thread.patientName}
              doctorName={thread.doctorName}
              onPick={(r) => setText((cur) => (cur.trim() ? `${cur.trimEnd()}\n${r}` : r))}
            />
          ) : null}
          {!isDoctor ? (
            <span className="text-[11px] text-muted-foreground">
              {t("engage.msgOpenUntil", {
                date: formatDate(thread.windowEndsAt),
                n: thread.remaining,
              })}
            </span>
          ) : null}
        </form>
      ) : (
        <p className="rounded-xl bg-muted/60 px-3 py-2 text-xs text-muted-foreground">{closedText}</p>
      )}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
