"use client";

import { useState } from "react";
import { BookUser, Lock, Plus, Tags, X } from "lucide-react";
import Link from "next/link";
import { formatDateTime } from "@/lib/format-ist";
import { tagTone } from "@/lib/tag-tone";

/** Plan E2: the doctor's private tags and note on a patient's file. */

type Book = {
  tags: string[];
  note: string | null;
  updatedAt: string | null;
  known: { tag: string; count: number }[];
  suggested: string[];
};

export function PatientBookCard({
  patientKey,
  initial,
}: {
  patientKey: string;
  initial: Book;
}) {
  const [book, setBook] = useState(initial);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState(initial.note ?? "");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(body: { tags?: string[]; note?: string }) {
    setBusy(true);
    setError(null);
    setSaved(false);
    const res = await fetch(
      `/api/v1/doctors/me/patients/${encodeURIComponent(patientKey)}/book`,
      {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      },
    ).catch(() => null);
    const j = res ? await res.json().catch(() => null) : null;
    setBusy(false);
    if (!res?.ok) {
      setError(j?.message ?? "Could not save. Please try again.");
      return false;
    }
    setBook(j as Book);
    return true;
  }

  function addTag(raw: string) {
    const t = raw.trim().toLowerCase();
    if (t.length < 2 || book.tags.includes(t)) return;
    if (book.tags.length >= 8) {
      setError("Use up to 8 tags.");
      return;
    }
    setDraft("");
    void save({ tags: [...book.tags, t] });
  }

  const offers = [...book.known.map((k) => k.tag), ...book.suggested]
    .filter((t) => !book.tags.includes(t))
    .slice(0, 8);

  return (
    <section
      className="uv-panel flex flex-col gap-3 p-4 sm:p-5"
      aria-labelledby="book-h"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-lavender-soft text-hue-lavender">
          <BookUser className="size-4" aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 id="book-h" className="text-base font-semibold">
            Your tags and note
          </h2>
          <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Lock className="size-3" aria-hidden />
            Private to you. The patient never sees them; your assistants see
            tags only.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {book.tags.map((t) => (
          <span
            key={t}
            className={`inline-flex items-center gap-1 rounded-full py-1 pl-2.5 pr-1 text-xs font-medium ${tagTone(t)}`}
          >
            {t}
            <button
              type="button"
              className="grid size-5 place-items-center rounded-full hover:bg-black/10"
              onClick={() =>
                void save({ tags: book.tags.filter((x) => x !== t) })
              }
              aria-label={`Remove tag ${t}`}
              disabled={busy}
            >
              <X className="size-3" aria-hidden />
            </button>
          </span>
        ))}
        <form
          className="inline-flex items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            addTag(draft);
          }}
        >
          <input
            className="uv-input h-8 w-36 px-2 text-xs"
            value={draft}
            maxLength={24}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Add a tag"
            aria-label="New tag"
            list="book-tag-options"
          />
          <datalist id="book-tag-options">
            {book.known.map((k) => (
              <option key={k.tag} value={k.tag} />
            ))}
          </datalist>
          <button
            type="submit"
            className="uv-btn-secondary h-8 px-2 text-xs"
            disabled={busy || draft.trim().length < 2}
          >
            <Plus className="size-3.5" aria-hidden />
            Add
          </button>
        </form>
      </div>
      {offers.length ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground">Quick add:</span>
          {offers.map((t) => (
            <button
              key={t}
              type="button"
              disabled={busy}
              onClick={() => addTag(t)}
              className="rounded-full border border-dashed border-border px-2 py-0.5 text-[11px] text-muted-foreground hover:border-brand hover:text-brand"
            >
              + {t}
            </button>
          ))}
        </div>
      ) : null}

      <label className="flex flex-col gap-1 text-xs font-medium">
        Note
        <textarea
          className="uv-input min-h-20 py-2 text-sm font-normal"
          maxLength={2000}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            setSaved(false);
          }}
          placeholder="e.g. Prefers morning slots. Son Ravi usually comes along. Allergic to sulfa drugs: double-check."
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="uv-btn-primary h-9 px-4 text-sm"
          disabled={busy || note.trim() === (book.note ?? "")}
          onClick={async () => {
            if (await save({ note })) setSaved(true);
          }}
        >
          {busy ? "Saving…" : "Save note"}
        </button>
        {saved ? <span className="text-xs text-hue-mint">Saved</span> : null}
        {book.updatedAt ? (
          <span className="text-xs text-muted-foreground">
            Last changed {formatDateTime(book.updatedAt)}
          </span>
        ) : null}
        {book.tags[0] ? (
          <Link
            href={`/doctor/patients?tag=${encodeURIComponent(book.tags[0])}`}
            className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
          >
            <Tags className="size-3.5" aria-hidden />
            Patients tagged “{book.tags[0]}”
          </Link>
        ) : null}
      </div>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
