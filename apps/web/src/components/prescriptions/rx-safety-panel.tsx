"use client";

import { useEffect, useRef, useState } from "react";
import {
  Baby,
  CalendarDays,
  CircleCheck,
  Info,
  OctagonAlert,
  PenLine,
  Scale,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import type { RxSafetyWarning } from "@docbook/validation";
import {
  HealthFactsForm,
  dobToDisplay,
  type HealthFacts,
} from "./health-facts-form";

type SafetyLine = {
  medicineName: string;
  dosage?: string | null;
  genericName?: string | null;
  form?: string | null;
  frequency?: string | null;
  duration?: string | null;
  instructions?: string | null;
};

export type SafetyState = {
  warnings: RxSafetyWarning[];
  patient: {
    ageYears: number | null;
    weightKg: number | null;
    weightFrom: "visit" | "record" | null;
    profile: HealthFacts & { updatedAt: string | null };
    intakeAllergies: string | null;
  };
};

const LOOK = {
  stop: {
    icon: OctagonAlert,
    box: "border-destructive/30 bg-destructive/5",
    icon_: "text-destructive",
    label: "Stop and check",
  },
  check: {
    icon: TriangleAlert,
    box: "border-hue-amber/30 bg-hue-amber-soft",
    icon_: "text-hue-amber",
    label: "Check",
  },
  info: {
    icon: Info,
    box: "border-hue-sky/30 bg-hue-sky-soft",
    icon_: "text-hue-sky",
    label: "Note",
  },
} as const;

function ageText(age: number | null) {
  if (age == null) return null;
  if (age < 1) return `${Math.max(0, Math.round(age * 12))} months`;
  if (age < 5) {
    const y = Math.floor(age);
    const m = Math.round((age - y) * 12);
    return m ? `${y} y ${m} m` : `${y} years`;
  }
  return `${Math.floor(age)} years`;
}

/**
 * Consult safety card: the patient's allergies, age, weight and pregnancy,
 * and live warnings for the medicines being written.
 */
export function RxSafetyPanel({
  appointmentId,
  lines,
  weightHint,
  onResult,
}: {
  appointmentId: string;
  lines: SafetyLine[];
  /** Weight typed in this visit's vitals (not yet saved). */
  weightHint?: string;
  onResult: (s: SafetyState | null) => void;
}) {
  const [state, setState] = useState<SafetyState | null>(null);
  const [editing, setEditing] = useState(false);
  const [version, setVersion] = useState(0);
  const onResultRef = useRef(onResult);
  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  const typed = Number.parseFloat(weightHint ?? "") || 0;
  const key = JSON.stringify(
    lines
      .filter((l) => l.medicineName.trim())
      .map((l) => [
        l.medicineName,
        l.dosage,
        l.genericName,
        l.form,
        l.frequency,
        l.instructions,
      ]),
  );

  useEffect(() => {
    const ctl = new AbortController();
    const t = setTimeout(() => {
      void fetch(`/api/v1/me/consult/${appointmentId}/safety`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          items: lines,
          weightKg: typed > 0 ? typed : null,
        }),
        signal: ctl.signal,
      })
        .then((r) => (r.ok ? (r.json() as Promise<SafetyState>) : null))
        .then((j) => {
          if (!j) return;
          setState(j);
          onResultRef.current(j);
        })
        .catch(() => undefined);
    }, 450);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
    // `key` captures the lines that matter; `version` re-runs after a facts save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appointmentId, key, version, typed]);

  async function saveFacts(next: HealthFacts) {
    const res = await fetch(
      `/api/v1/me/consult/${appointmentId}/health-profile`,
      {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(next),
      },
    ).catch(() => null);
    if (!res?.ok) {
      const j = (await res?.json().catch(() => null)) as {
        message?: string;
      } | null;
      return j?.message ?? "Could not save.";
    }
    setEditing(false);
    setVersion((v) => v + 1);
    return null;
  }

  const p = state?.patient;
  const typedWeight = Number.parseFloat(weightHint ?? "");
  const weight =
    Number.isFinite(typedWeight) && typedWeight > 0 ? typedWeight : p?.weightKg;
  const allergies = p?.profile.allergies ?? [];
  const warnings = state?.warnings ?? [];
  const filled = lines.some((l) => l.medicineName.trim());

  return (
    <section
      className="flex flex-col gap-3 rounded-xl border border-border p-3.5 print:hidden"
      aria-label="Safety checks"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-mint-soft text-hue-mint">
            <ShieldCheck className="size-4.5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold">Safety checks</h2>
            <p className="text-xs text-muted-foreground">
              Allergies, doses, duplicates, children and pregnancy. Drug
              interactions are not checked yet.
            </p>
          </div>
        </div>
        <button
          type="button"
          className="uv-btn-ghost h-8 text-xs"
          onClick={() => setEditing((e) => !e)}
          aria-expanded={editing}
        >
          <PenLine className="size-3.5" aria-hidden />
          {editing ? "Close" : "Update facts"}
        </button>
      </div>

      {p ? (
        <div className="flex flex-wrap gap-1.5 text-xs">
          <span
            className={`inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 font-medium ${
              allergies.length
                ? "bg-hue-peach-soft text-hue-peach"
                : "bg-muted text-muted-foreground"
            }`}
          >
            <ShieldAlert className="size-3.5" aria-hidden />
            {allergies.length
              ? `Allergic: ${allergies.join(", ")}`
              : "No allergies recorded"}
          </span>
          {p.intakeAllergies ? (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-hue-peach-soft px-2.5 font-medium text-hue-peach">
              <ShieldAlert className="size-3.5" aria-hidden />
              Patient wrote: {p.intakeAllergies}
            </span>
          ) : null}
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-hue-teal-soft px-2.5 font-medium text-hue-teal">
            <CalendarDays className="size-3.5" aria-hidden />
            {ageText(p.ageYears) ?? "Age not set"}
            {p.profile.dateOfBirth ? (
              <span className="font-normal opacity-80">
                ({dobToDisplay(p.profile.dateOfBirth)})
              </span>
            ) : null}
          </span>
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-hue-sky-soft px-2.5 font-medium text-hue-sky">
            <Scale className="size-3.5" aria-hidden />
            {weight ? `${weight} kg` : "Weight not recorded"}
            {weight &&
            !(Number.isFinite(typedWeight) && typedWeight > 0) &&
            p.weightFrom === "record" ? (
              <span className="font-normal opacity-80">(from records)</span>
            ) : null}
          </span>
          {p.profile.pregnancy ? (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-hue-lavender-soft px-2.5 font-medium text-hue-lavender">
              <Baby className="size-3.5" aria-hidden />
              {p.profile.pregnancy === "pregnant"
                ? "Pregnant"
                : "Breastfeeding"}
            </span>
          ) : null}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Loading…</p>
      )}

      {editing && p ? (
        <div className="rounded-xl border border-border p-3">
          <HealthFactsForm
            value={p.profile}
            onSave={saveFacts}
            saveLabel="Save and re-check"
            compact
          />
        </div>
      ) : null}

      {filled && state ? (
        warnings.length ? (
          <ul className="flex flex-col gap-2" aria-live="polite">
            {warnings.map((w) => {
              const look = LOOK[w.level];
              const Icon = look.icon;
              return (
                <li
                  key={`${w.kind}-${w.title}`}
                  className={`flex items-start gap-2.5 rounded-xl border p-3 ${look.box}`}
                >
                  <Icon
                    className={`mt-0.5 size-4 shrink-0 ${look.icon_}`}
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium">
                      <span className="sr-only">{look.label}: </span>
                      {w.title}
                    </p>
                    <p className="text-xs text-muted-foreground">{w.detail}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p
            className="flex items-center gap-2 rounded-xl bg-hue-mint-soft p-3 text-sm text-hue-mint"
            aria-live="polite"
          >
            <CircleCheck className="size-4 shrink-0" aria-hidden />
            No problems found in these checks.
          </p>
        )
      ) : null}
    </section>
  );
}
