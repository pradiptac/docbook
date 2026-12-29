"use client";

import { useState } from "react";
import { Eye, EyeOff, Globe, Heart, Lock, Quote } from "lucide-react";
import type { DoctorThankYou } from "@docbook/business-logic";
import { formatDate } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "from", header: "From" },
  { id: "note", header: "Note" },
  { id: "date", header: "Date" },
  { id: "profile", header: "Profile" },
  { id: "actions", header: "Show or hide", actions: true },
];

const CARD = [
  "bg-hue-rose-soft/60 border-hue-rose/20",
  "bg-hue-peach-soft/60 border-hue-peach/20",
  "bg-hue-lavender-soft/60 border-hue-lavender/20",
  "bg-hue-mint-soft/60 border-hue-mint/20",
  "bg-hue-sky-soft/60 border-hue-sky/20",
  "bg-hue-amber-soft/60 border-hue-amber/20",
];
const ICON = [
  "text-hue-rose",
  "text-hue-peach",
  "text-hue-lavender",
  "text-hue-mint",
  "text-hue-sky",
  "text-hue-amber",
];

export function ThankYouWall({
  enabled: initialEnabled,
  notes: initialNotes,
}: {
  enabled: boolean;
  notes: DoctorThankYou[];
}) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [notes, setNotes] = useState(initialNotes);
  const [busy, setBusy] = useState<string | null>(null);

  async function toggleProfile() {
    setBusy("profile");
    const res = await fetch("/api/v1/doctors/me/thank-you-notes", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ enabled: !enabled }),
    }).catch(() => null);
    setBusy(null);
    if (res?.ok) setEnabled(!enabled);
  }

  async function toggleHidden(n: DoctorThankYou) {
    setBusy(n.id);
    const res = await fetch(`/api/v1/doctors/me/thank-you-notes/${n.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ hidden: !n.hidden }),
    }).catch(() => null);
    setBusy(null);
    if (res?.ok)
      setNotes((cur) =>
        cur.map((x) => (x.id === n.id ? { ...x, hidden: !x.hidden } : x)),
      );
  }

  const shown = notes.filter((n) => n.publicOk && !n.hidden).length;

  const visibility = (n: DoctorThankYou) =>
    n.publicOk ? (
      <button
        type="button"
        disabled={busy === n.id}
        onClick={() => void toggleHidden(n)}
        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium text-foreground transition-colors hover:bg-background/70"
      >
        {n.hidden ? (
          <EyeOff className="size-3.5" aria-hidden />
        ) : (
          <Eye className="size-3.5" aria-hidden />
        )}
        {n.hidden ? "Hidden from profile" : "Can show on profile"}
      </button>
    ) : (
      <span className="inline-flex items-center gap-1">
        <Lock className="size-3.5" aria-hidden />
        Private
      </span>
    );

  return (
    <div className="flex flex-col gap-4">
      <section className="uv-panel flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-sky-soft text-hue-sky">
            <Globe className="size-5" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-semibold">
              Show notes on my public profile
            </p>
            <p className="text-xs text-muted-foreground">
              {enabled
                ? `${shown} note${shown === 1 ? "" : "s"} visible to people looking at your profile.`
                : "Off. Only you see these notes."}{" "}
              Only notes the patient allowed can show, with a first name and
              initial at most.
            </p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Show notes on my public profile"
          disabled={busy === "profile"}
          onClick={toggleProfile}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${enabled ? "bg-brand" : "bg-muted-foreground/30"}`}
        >
          <span
            className={`absolute left-0 top-0.5 size-5 rounded-full bg-white shadow transition-transform ${enabled ? "translate-x-[22px]" : "translate-x-0.5"}`}
          />
        </button>
      </section>

      {notes.length === 0 ? (
        <div className="uv-panel flex flex-col items-center gap-2 p-8 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-hue-rose-soft text-hue-rose">
            <Heart className="size-6" aria-hidden />
          </span>
          <p className="font-medium">No notes yet</p>
          <p className="max-w-md text-sm text-muted-foreground">
            After a completed visit, patients can send you a few words of thanks
            from their visit summary. They will show up here.
          </p>
        </div>
      ) : (
        <DataList
          listId="doctor-thank-you-notes"
          label="Thank-you notes"
          columns={COLUMNS}
          cardsClassName="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
          rows={notes.map((n, i) => ({
            id: n.id,
            cells: {
              from: { v: n.from },
              note: { v: n.body },
              date: { v: formatDate(n.at), sort: n.at },
              profile: { v: !n.publicOk ? "Private" : n.hidden ? "Hidden from profile" : "Can show on profile" },
              actions: { v: null, node: visibility(n) },
            },
            card: (
              <div className={`flex flex-col gap-3 rounded-2xl border p-4 ${CARD[i % CARD.length]} ${n.hidden ? "opacity-60" : ""}`}>
                <div className="flex items-start gap-2">
                  <Quote className={`mt-0.5 size-4 shrink-0 ${ICON[i % ICON.length]}`} aria-hidden />
                  <p className="text-sm leading-relaxed">{n.body}</p>
                </div>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    <span className="font-medium text-foreground">{n.from}</span> · {formatDate(n.at)}
                    {n.isNew ? (
                      <span className="ml-1.5 rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-semibold text-on-brand">New</span>
                    ) : null}
                  </span>
                  {visibility(n)}
                </div>
              </div>
            ),
          }))}
        />
      )}
    </div>
  );
}
