"use client";

import { useEffect, useState } from "react";
import { Heart, Send } from "lucide-react";

type Note = {
  id: string;
  body: string;
  publicOk: boolean;
  showName: boolean;
  at: string;
};

/** "Say thank you" after a completed visit. One note per visit. */
export function ThankYouCard({
  appointmentId,
  doctorName,
}: {
  appointmentId: string;
  doctorName: string;
}) {
  const [note, setNote] = useState<Note | null | undefined>(undefined);
  const [text, setText] = useState("");
  const [publicOk, setPublicOk] = useState(true);
  const [showName, setShowName] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    fetch(`/api/v1/me/visits/${encodeURIComponent(appointmentId)}/thanks`, {
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : { note: null }))
      .then((d: { note: Note | null }) => live && setNote(d.note))
      .catch(() => live && setNote(null));
    return () => {
      live = false;
    };
  }, [appointmentId]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch(
      `/api/v1/me/visits/${encodeURIComponent(appointmentId)}/thanks`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body: text, publicOk, showName }),
      },
    ).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    setBusy(false);
    if (!res?.ok) {
      setError(body?.message ?? "Could not send. Try again.");
      return;
    }
    setNote(body as Note);
  }

  if (note === undefined) return null;

  return (
    <section
      className="uv-panel flex flex-col gap-3 p-4"
      aria-labelledby={`thanks-${appointmentId}`}
    >
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-rose-soft text-hue-rose">
          <Heart className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2
            id={`thanks-${appointmentId}`}
            className="text-base font-semibold"
          >
            {note
              ? `You thanked ${doctorName}`
              : `Say thank you to ${doctorName}`}
          </h2>
          <p className="text-xs text-muted-foreground">
            {note
              ? "Doctors read every note. It means a lot."
              : "A few kind words after a good visit. The doctor gets your note straight away."}
          </p>
        </div>
      </div>
      {note ? (
        <blockquote className="rounded-xl bg-hue-rose-soft/50 px-3 py-2 text-sm">
          “{note.body}”
        </blockquote>
      ) : (
        <form onSubmit={send} className="flex flex-col gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 300))}
            rows={3}
            aria-label="Your thank-you note"
            placeholder="e.g. Thank you for explaining everything so patiently."
            className="uv-input py-2 text-sm"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {text.trim().length < 10
                ? "At least 10 characters"
                : `${300 - text.length} left`}
            </span>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={publicOk}
              onChange={(e) => setPublicOk(e.target.checked)}
              className="size-4"
            />
            The doctor may show it on their public profile
          </label>
          {publicOk ? (
            <label className="flex items-center gap-2 pl-6 text-sm">
              <input
                type="checkbox"
                checked={showName}
                onChange={(e) => setShowName(e.target.checked)}
                className="size-4"
              />
              Show my first name (otherwise &quot;A patient&quot;)
            </label>
          ) : null}
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={busy || text.trim().length < 10}
            className="uv-btn-primary h-9 w-fit gap-1.5 text-sm"
          >
            <Send className="size-4" aria-hidden />
            Send thank-you
          </button>
        </form>
      )}
    </section>
  );
}
