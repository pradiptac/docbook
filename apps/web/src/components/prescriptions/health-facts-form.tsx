"use client";

import { useState } from "react";
import { Baby, CalendarDays, Plus, ShieldAlert, User, X } from "lucide-react";

export type HealthFacts = {
  allergies: string[];
  sex: string | null;
  /** YYYY-MM-DD */
  dateOfBirth: string | null;
  pregnancy: string | null;
};

const SEX = [
  ["", "Not set"],
  ["female", "Female"],
  ["male", "Male"],
  ["other", "Other"],
] as const;

const PREGNANCY = [
  ["", "No"],
  ["pregnant", "Pregnant"],
  ["breastfeeding", "Breastfeeding"],
] as const;

const COMMON_ALLERGIES = [
  "Penicillin",
  "Sulfa",
  "Aspirin / NSAIDs",
  "Cephalosporin",
  "Peanuts",
  "Latex",
];

/** "1990-03-07" → "07/03/1990" */
export function dobToDisplay(iso: string | null) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

/** "07/03/1990" → "1990-03-07"; "" → null; anything else → undefined (invalid). */
function dobFromDisplay(text: string): string | null | undefined {
  const t = text.trim();
  if (!t) return null;
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t);
  if (!m) return undefined;
  const iso = `${m[3]}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}`;
  const d = new Date(`${iso}T00:00:00Z`);
  if (
    Number.isNaN(d.getTime()) ||
    d.toISOString().slice(0, 10) !== iso ||
    d > new Date()
  )
    return undefined;
  return iso;
}

/**
 * Allergies, sex, date of birth and pregnancy: the facts the prescription
 * safety checks use. Shared by the patient's health page and the consult.
 */
export function HealthFactsForm({
  value,
  onSave,
  saveLabel = "Save",
  compact = false,
}: {
  value: HealthFacts;
  onSave: (next: HealthFacts) => Promise<string | null>;
  saveLabel?: string;
  compact?: boolean;
}) {
  const [allergies, setAllergies] = useState(value.allergies);
  const [draft, setDraft] = useState("");
  const [sex, setSex] = useState(value.sex ?? "");
  const [dob, setDob] = useState(dobToDisplay(value.dateOfBirth));
  const [pregnancy, setPregnancy] = useState(value.pregnancy ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  function addAllergy(raw: string) {
    const a = raw.trim();
    if (!a) return;
    if (!allergies.some((x) => x.toLowerCase() === a.toLowerCase()))
      setAllergies((l) => [...l, a].slice(0, 20));
    setDraft("");
  }

  async function save() {
    const iso = dobFromDisplay(dob);
    if (iso === undefined)
      return setMsg({
        ok: false,
        text: "Write the date of birth as dd/mm/yyyy.",
      });
    const pending = draft.trim() ? [...allergies, draft.trim()] : allergies;
    setBusy(true);
    setMsg(null);
    const err = await onSave({
      allergies: pending,
      sex: sex || null,
      dateOfBirth: iso,
      pregnancy: sex === "male" ? null : pregnancy || null,
    });
    setBusy(false);
    if (!err) {
      setAllergies(pending);
      setDraft("");
    }
    setMsg(err ? { ok: false, text: err } : { ok: true, text: "Saved" });
  }

  const field = "flex flex-col gap-1 text-xs font-medium text-muted-foreground";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <ShieldAlert className="size-3.5 text-hue-peach" aria-hidden />
          Allergies
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {allergies.length ? (
            allergies.map((a) => (
              <span
                key={a}
                className="inline-flex h-7 items-center gap-1 rounded-full bg-hue-peach-soft px-2.5 text-xs font-medium text-hue-peach"
              >
                {a}
                <button
                  type="button"
                  onClick={() => setAllergies((l) => l.filter((x) => x !== a))}
                  aria-label={`Remove ${a}`}
                >
                  <X className="size-3" />
                </button>
              </span>
            ))
          ) : (
            <span className="text-xs text-muted-foreground">
              No known allergies
            </span>
          )}
        </div>
        <div className="flex gap-2">
          <input
            className="uv-input h-9 min-w-0 flex-1 text-sm"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addAllergy(draft);
              }
            }}
            placeholder="Medicine or food, e.g. Penicillin"
            aria-label="Add an allergy"
            maxLength={60}
          />
          <button
            type="button"
            className="uv-btn-secondary h-9"
            onClick={() => addAllergy(draft)}
            disabled={!draft.trim()}
          >
            <Plus className="size-4" aria-hidden />
            Add
          </button>
        </div>
        {!compact ? (
          <div className="flex flex-wrap gap-1.5">
            {COMMON_ALLERGIES.filter((c) => !allergies.includes(c)).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => addAllergy(c)}
                className="h-7 rounded-full border border-border px-2.5 text-xs text-muted-foreground hover:text-foreground"
              >
                + {c}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <label className={field}>
          <span className="flex items-center gap-1.5">
            <User className="size-3.5 text-hue-sky" aria-hidden />
            Sex
          </span>
          <select
            className="uv-input h-9 text-sm"
            value={sex}
            onChange={(e) => setSex(e.target.value)}
          >
            {SEX.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className={field}>
          <span className="flex items-center gap-1.5">
            <CalendarDays className="size-3.5 text-hue-teal" aria-hidden />
            Date of birth
          </span>
          <input
            className="uv-input h-9 text-sm tabular-nums"
            value={dob}
            onChange={(e) => setDob(e.target.value)}
            placeholder="dd/mm/yyyy"
            inputMode="numeric"
            maxLength={10}
          />
        </label>
        {sex !== "male" ? (
          <label className={`${field} col-span-2 sm:col-span-1`}>
            <span className="flex items-center gap-1.5">
              <Baby className="size-3.5 text-hue-lavender" aria-hidden />
              Pregnant or breastfeeding
            </span>
            <select
              className="uv-input h-9 text-sm"
              value={pregnancy}
              onChange={(e) => setPregnancy(e.target.value)}
            >
              {PREGNANCY.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          className="uv-btn-primary h-9"
          onClick={() => void save()}
          disabled={busy}
        >
          {busy ? "Saving…" : saveLabel}
        </button>
        {msg ? (
          <span
            role="status"
            className={`text-xs ${msg.ok ? "text-hue-mint" : "text-destructive"}`}
          >
            {msg.text}
          </span>
        ) : null}
      </div>
    </div>
  );
}
