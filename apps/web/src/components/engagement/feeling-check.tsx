"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarPlus, Frown, Meh, PhoneCall, Send, Smile } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";

const OPTIONS = [
  { key: "better", icon: Smile },
  { key: "same", icon: Meh },
  { key: "worse", icon: Frown },
] as const;

/**
 * "How are you feeling?" three days after the visit. "Worse" tells the
 * doctor, lets the patient say what is wrong, and offers next steps.
 */
export function FeelingCheck({
  appointmentId,
  initial,
  initialNote = null,
  doctorSlug,
  doctorName,
}: {
  appointmentId: string;
  initial: string | null;
  initialNote?: string | null;
  doctorSlug?: string;
  doctorName?: string;
}) {
  const t = useT();
  const [value, setValue] = useState(initial);
  const [note, setNote] = useState("");
  const [sentNote, setSentNote] = useState(initialNote);
  const [busy, setBusy] = useState(false);

  async function post(feeling: string, withNote?: string) {
    const res = await fetch(`/api/v1/me/visits/${appointmentId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        feeling,
        ...(withNote !== undefined ? { note: withNote } : {}),
      }),
    }).catch(() => null);
    return Boolean(res?.ok);
  }

  async function answer(feeling: string) {
    setValue(feeling);
    await post(feeling);
  }

  async function sendNote(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    setBusy(true);
    if (await post("worse", note)) {
      setSentNote(note.trim());
      setNote("");
    }
    setBusy(false);
  }

  return (
    <section className="uv-panel flex flex-col gap-3 p-4">
      <h2 className="text-base font-semibold">{t("engage.feelQuestion")}</h2>
      <div className="grid grid-cols-3 gap-2">
        {OPTIONS.map(({ key, icon: Icon }) => (
          <button
            key={key}
            type="button"
            aria-pressed={value === key}
            onClick={() => void answer(key)}
            className={`flex flex-col items-center gap-1 rounded-2xl border px-2 py-3 text-sm font-medium transition-all ${
              value === key
                ? key === "worse"
                  ? "db-pop-in border-hue-rose bg-hue-rose-soft text-hue-rose"
                  : "db-pop-in border-brand bg-brand-soft text-brand"
                : "border-border text-muted-foreground hover:border-brand/40 hover:text-foreground"
            }`}
          >
            <Icon className="size-6" aria-hidden />
            {t(`engage.feel_${key}`)}
          </button>
        ))}
      </div>
      {value ? (
        <p className="text-sm text-muted-foreground">
          {value === "worse"
            ? t("engage.feelWorseThanks")
            : t("engage.feelThanks")}
        </p>
      ) : null}

      {value === "worse" ? (
        <div className="flex flex-col gap-3 rounded-xl bg-hue-rose-soft/50 p-3">
          {sentNote ? (
            <p className="text-sm">
              <span className="font-medium">
                You told {doctorName ?? "the doctor"}:
              </span>{" "}
              {sentNote}
            </p>
          ) : null}
          <form onSubmit={sendNote} className="flex flex-col gap-2">
            <label
              htmlFor={`feel-note-${appointmentId}`}
              className="text-sm font-medium"
            >
              {sentNote
                ? "Anything new to add?"
                : "What is bothering you? (optional)"}
            </label>
            <textarea
              id={`feel-note-${appointmentId}`}
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 300))}
              rows={2}
              placeholder="e.g. The fever came back last night"
              className="uv-input py-2 text-sm"
            />
            <button
              type="submit"
              disabled={busy || !note.trim() || note.trim() === sentNote}
              className="uv-btn-primary h-9 w-fit gap-1.5 text-sm"
            >
              <Send className="size-4" aria-hidden />
              Send to {doctorName ?? "the doctor"}
            </button>
          </form>
          <div className="flex flex-wrap gap-2">
            {doctorSlug ? (
              <Link
                href={`/book/${doctorSlug}`}
                className="uv-btn-secondary h-9 gap-1.5 text-sm"
              >
                <CalendarPlus className="size-4" aria-hidden />
                Book a follow-up
              </Link>
            ) : null}
            <a
              href="tel:112"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-hue-rose hover:bg-hue-rose-soft"
            >
              <PhoneCall className="size-4" aria-hidden />
              Severe? Call 112
            </a>
          </div>
        </div>
      ) : null}
    </section>
  );
}
