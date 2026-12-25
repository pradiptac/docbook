"use client";

import { useEffect, useState } from "react";
import { BookmarkPlus, ClipboardType, Trash2, X } from "lucide-react";

/** Plan E2: one-tap visit-note templates by complaint, on the consult screen. */

export type NoteFields = {
  chiefComplaint: string;
  examination: string;
  assessment: string;
  plan: string;
};

type Tpl = {
  id: string | null;
  title: string;
  chiefComplaint: string | null;
  examination: string | null;
  assessment: string | null;
  plan: string | null;
  uses: number;
};

type Data = { mine: Tpl[]; starters: Tpl[] };

const KEYS = ["chiefComplaint", "examination", "assessment", "plan"] as const;

const TONES = [
  "border-hue-teal/30 bg-hue-teal-soft text-hue-teal",
  "border-hue-sky/30 bg-hue-sky-soft text-hue-sky",
  "border-hue-lavender/30 bg-hue-lavender-soft text-hue-lavender",
  "border-hue-peach/30 bg-hue-peach-soft text-hue-peach",
  "border-hue-mint/30 bg-hue-mint-soft text-hue-mint",
  "border-hue-amber/30 bg-hue-amber-soft text-hue-amber",
];

/** Empty boxes take the template text; boxes you already wrote in stay as they are. */
export function fillFromTemplate(
  note: NoteFields,
  tpl: Pick<Tpl, (typeof KEYS)[number]>,
) {
  const next = { ...note };
  let filled = 0;
  for (const k of KEYS) {
    const v = tpl[k];
    if (v && !next[k].trim()) {
      next[k] = v;
      filled += 1;
    }
  }
  return { next, filled };
}

export function NoteTemplateBar({
  note,
  onApply,
}: {
  note: NoteFields;
  onApply: (next: NoteFields) => void;
}) {
  const [data, setData] = useState<Data | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void fetch("/api/v1/doctors/me/note-templates", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (live) setData(d);
      })
      .catch(() => null);
    return () => {
      live = false;
    };
  }, []);

  function apply(t: Tpl) {
    const { next, filled } = fillFromTemplate(note, t);
    onApply(next);
    setFlash(
      filled
        ? `“${t.title}” filled ${filled} empty ${filled === 1 ? "box" : "boxes"}. Replace the __ blanks.`
        : `Nothing filled: every box already has text. Clear a box to use “${t.title}”.`,
    );
    if (t.id)
      void fetch(`/api/v1/doctors/me/note-templates/${t.id}/use`, {
        method: "POST",
      }).catch(() => null);
  }

  async function saveCurrent() {
    setError(null);
    setSaving(true);
    const res = await fetch("/api/v1/doctors/me/note-templates", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: name, ...note }),
    }).catch(() => null);
    const j = res ? await res.json().catch(() => null) : null;
    setSaving(false);
    if (!res?.ok) {
      setError(j?.message ?? "Could not save the template.");
      return;
    }
    setData(j);
    setName("");
    setFlash(`Saved “${name.trim()}” to your templates.`);
  }

  async function remove(t: Tpl) {
    if (!t.id) return;
    const res = await fetch(`/api/v1/doctors/me/note-templates/${t.id}`, {
      method: "DELETE",
    }).catch(() => null);
    if (res?.ok) setData(await res.json());
  }

  if (!data) return null;
  const all = [...data.mine, ...data.starters];
  const hasText = KEYS.some((k) => note[k].trim());

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-dashed border-border p-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
          <ClipboardType className="size-3.5 text-hue-lavender" aria-hidden />
          Templates
        </span>
        {all.map((t, i) => (
          <span
            key={t.id ?? `s-${t.title}`}
            className="inline-flex items-center"
          >
            <button
              type="button"
              onClick={() => apply(t)}
              title={[t.chiefComplaint, t.assessment]
                .filter(Boolean)
                .join(" · ")}
              className={`inline-flex h-7 items-center rounded-full border px-2.5 text-xs font-medium transition-colors hover:brightness-95 ${TONES[i % TONES.length]} ${
                editing && t.id ? "rounded-r-none border-r-0" : ""
              }`}
            >
              {t.title}
              {t.id ? null : (
                <span className="ml-1 text-[10px] font-normal opacity-70">
                  ready-made
                </span>
              )}
            </button>
            {editing && t.id ? (
              <button
                type="button"
                onClick={() => void remove(t)}
                className="inline-flex h-7 items-center rounded-r-full border border-l-0 border-border px-1.5 text-muted-foreground hover:text-destructive"
                aria-label={`Delete template ${t.title}`}
              >
                <Trash2 className="size-3" aria-hidden />
              </button>
            ) : null}
          </span>
        ))}
        {data.mine.length ? (
          <button
            type="button"
            className="ml-auto text-[11px] text-muted-foreground hover:text-foreground"
            onClick={() => setEditing((v) => !v)}
          >
            {editing ? "Done" : "Edit"}
          </button>
        ) : null}
      </div>
      {hasText ? (
        <form
          className="flex flex-wrap items-center gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            void saveCurrent();
          }}
        >
          <BookmarkPlus
            className="size-3.5 text-muted-foreground"
            aria-hidden
          />
          <input
            className="uv-input h-7 w-44 px-2 text-xs"
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            placeholder="Save this note as… e.g. Migraine"
            aria-label="Template name"
          />
          <button
            type="submit"
            className="uv-btn-ghost h-7 px-2 text-xs"
            disabled={saving || name.trim().length < 2}
          >
            {saving ? "Saving…" : "Save template"}
          </button>
        </form>
      ) : null}
      {flash || error ? (
        <p
          className={`flex items-start gap-1.5 text-xs ${error ? "text-destructive" : "text-hue-teal"}`}
          role="status"
        >
          <span className="flex-1">{error ?? flash}</span>
          <button
            type="button"
            onClick={() => {
              setFlash(null);
              setError(null);
            }}
            aria-label="Dismiss"
          >
            <X className="size-3" aria-hidden />
          </button>
        </p>
      ) : null}
    </div>
  );
}
