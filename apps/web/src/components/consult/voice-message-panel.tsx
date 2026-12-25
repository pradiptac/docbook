"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCheck, Mic, RotateCcw, Send, Square, Trash2 } from "lucide-react";
import type { VoiceNoteView } from "@docbook/business-logic";
import { HUE_TILE } from "@/lib/hues";
import { cn } from "@/lib/utils";

type State = { voice: VoiceNoteView; canRecord: boolean; maxSeconds: number };

const fmt = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;

/** The best recording format this browser can make (Safari only does mp4). */
function pickMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  for (const m of [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ])
    if (MediaRecorder.isTypeSupported(m)) return m;
  return "";
}

/** Plan G3: record a short voice message for the patient, from the consult screen. */
export function VoiceMessagePanel({
  appointmentId,
  enabled,
}: {
  appointmentId: string;
  enabled: boolean;
}) {
  const [state, setState] = useState<State | null>(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [draft, setDraft] = useState<{
    blob: Blob;
    url: string;
    secs: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<number | null>(null);
  const started = useRef(0);
  const supported =
    typeof window !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia &&
    !!pickMime();
  const url = `/api/v1/doctors/me/visit-voice?appointmentId=${encodeURIComponent(appointmentId)}`;

  useEffect(() => {
    if (!enabled) return;
    fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: State | null) => j && setState(j))
      .catch(() => undefined);
  }, [url, enabled]);

  useEffect(
    () => () => {
      if (timer.current) window.clearInterval(timer.current);
      rec.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  useEffect(
    () => () => (draft ? URL.revokeObjectURL(draft.url) : undefined),
    [draft],
  );

  const max = state?.maxSeconds ?? 120;

  async function start() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickMime();
      const r = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond: 32000,
      });
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const secs = Math.max(
          1,
          Math.min(max, Math.round((Date.now() - started.current) / 1000)),
        );
        const blob = new Blob(chunks, { type: mimeType.split(";")[0] });
        setDraft({ blob, url: URL.createObjectURL(blob), secs });
      };
      rec.current = r;
      started.current = Date.now();
      setElapsed(0);
      r.start(1000);
      setRecording(true);
      timer.current = window.setInterval(() => {
        const s = (Date.now() - started.current) / 1000;
        setElapsed(s);
        if (s >= max) stop();
      }, 250);
    } catch {
      setError("Allow the microphone in your browser to record.");
    }
  }

  function stop() {
    if (timer.current) window.clearInterval(timer.current);
    timer.current = null;
    if (rec.current?.state === "recording") rec.current.stop();
    setRecording(false);
  }

  async function send() {
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      const ext = draft.blob.type.includes("mp4")
        ? "m4a"
        : draft.blob.type.includes("ogg")
          ? "ogg"
          : "webm";
      form.append("file", draft.blob, `voice.${ext}`);
      form.append("durationSec", String(draft.secs));
      const r = await fetch(url, { method: "POST", body: form });
      const j = (await r.json().catch(() => null)) as
        (State & { message?: string }) | null;
      if (!r.ok || !j)
        throw new Error(j?.message ?? "Couldn't send. Try again.");
      setState(j);
      setDraft(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(url, { method: "DELETE" });
      const j = (await r.json().catch(() => null)) as State | null;
      if (r.ok && j) setState(j);
    } finally {
      setBusy(false);
    }
  }

  if (!enabled || !state) return null;
  const voice = state.voice;

  return (
    <section
      className="uv-panel flex flex-col gap-3 p-4 print:hidden"
      aria-labelledby="voice-msg-h"
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-xl",
            HUE_TILE.lavender,
          )}
        >
          <Mic className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="voice-msg-h" className="text-sm font-semibold">
            Voice message for the patient
          </h2>
          <p className="text-xs text-muted-foreground">
            Up to {max / 60} minutes. It plays on their visit page beside the
            leaflets.
          </p>
        </div>
      </div>

      {voice && !draft && !recording ? (
        <div className="flex flex-col gap-2 rounded-xl bg-muted/50 p-3">
          <audio
            controls
            preload="none"
            src={`/api/v1/visits/${appointmentId}/voice?v=${encodeURIComponent(voice.createdAt)}`}
            className="h-10 w-full"
          />
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="tabular-nums">{fmt(voice.durationSec)}</span>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium",
                voice.heardAt ? HUE_TILE.mint : HUE_TILE.sky,
              )}
            >
              {voice.heardAt ? (
                <CheckCheck className="size-3" aria-hidden />
              ) : null}
              {voice.heardAt ? "Patient has listened" : "Sent, not played yet"}
            </span>
            {state.canRecord ? (
              <span className="ms-auto flex gap-2">
                <button
                  type="button"
                  onClick={start}
                  disabled={busy || !supported}
                  className="uv-btn-secondary inline-flex h-8 items-center gap-1.5 text-xs"
                >
                  <RotateCcw className="size-3.5" aria-hidden />
                  Record again
                </button>
                <button
                  type="button"
                  onClick={remove}
                  disabled={busy}
                  className="uv-btn-secondary inline-flex h-8 items-center gap-1.5 text-xs text-hue-rose"
                >
                  <Trash2 className="size-3.5" aria-hidden />
                  Delete
                </button>
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {recording ? (
        <div
          className="flex items-center gap-3 rounded-xl bg-hue-rose-soft p-3"
          role="status"
        >
          <span
            className="size-2.5 shrink-0 animate-pulse rounded-full bg-hue-rose"
            aria-hidden
          />
          <span className="text-sm font-medium tabular-nums">
            Recording {fmt(elapsed)} / {fmt(max)}
          </span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-background">
            <div
              className="h-full rounded-full bg-hue-rose transition-[width]"
              style={{ width: `${Math.min(100, (elapsed / max) * 100)}%` }}
            />
          </div>
          <button
            type="button"
            onClick={stop}
            className="uv-btn-primary inline-flex h-9 items-center gap-1.5"
          >
            <Square className="size-3.5" aria-hidden />
            Stop
          </button>
        </div>
      ) : null}

      {draft && !recording ? (
        <div className="flex flex-col gap-2 rounded-xl border border-dashed border-border p-3">
          <audio controls src={draft.url} className="h-10 w-full" />
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs tabular-nums text-muted-foreground">
              {fmt(draft.secs)} · listen before sending
            </span>
            <span className="ms-auto flex gap-2">
              <button
                type="button"
                onClick={() => setDraft(null)}
                disabled={busy}
                className="uv-btn-secondary h-9 text-sm"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={send}
                disabled={busy}
                className="uv-btn-primary inline-flex h-9 items-center gap-1.5"
              >
                <Send className="size-3.5" aria-hidden />
                {voice ? "Replace message" : "Send to patient"}
              </button>
            </span>
          </div>
        </div>
      ) : null}

      {!voice && !draft && !recording ? (
        state.canRecord ? (
          supported ? (
            <button
              type="button"
              onClick={start}
              className="uv-btn-secondary inline-flex items-center gap-2 self-start"
            >
              <Mic className="size-4 text-hue-lavender" aria-hidden />
              Record a voice message
            </button>
          ) : (
            <p className="text-xs text-muted-foreground">
              This browser can&apos;t record audio. Try Chrome, Edge or Safari.
            </p>
          )
        ) : (
          <p className="text-xs text-muted-foreground">
            Voice messages can&apos;t be added to this visit.
          </p>
        )
      ) : null}

      {error ? (
        <p className="text-xs text-hue-rose" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
