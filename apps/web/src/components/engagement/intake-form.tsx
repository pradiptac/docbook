"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";

type Intake = {
  symptoms: string | null;
  sinceWhen: string | null;
  allergies: string | null;
  currentMedicines: string | null;
  notes: string | null;
} | null;

const SINCE = ["sinceToday", "since2to3", "sinceWeek", "sinceMonth", "sinceLonger"] as const;

/** Pre-visit check-in: what the doctor should know before the visit. */
export function IntakeForm({ appointmentId, initial, open }: { appointmentId: string; initial: Intake; open: boolean }) {
  const t = useT();
  const router = useRouter();
  const [saved, setSaved] = useState(Boolean(initial));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(form: HTMLFormElement) {
    setBusy(true);
    setError(null);
    const f = new FormData(form);
    const body = Object.fromEntries(
      ["symptoms", "sinceWhen", "allergies", "currentMedicines", "notes"].map((k) => [k, String(f.get(k) ?? "")]),
    );
    const res = await fetch(`/api/v1/me/check-in/${appointmentId}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      const j = (await res?.json().catch(() => null)) as { message?: string } | null;
      setError(j?.message ?? t("engage.saveFailed"));
      return;
    }
    setSaved(true);
    router.refresh();
  }

  return (
    <form
      className="uv-panel flex flex-col gap-4 p-4 sm:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        void save(e.currentTarget);
      }}
    >
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">{t("engage.ciSymptoms")}</span>
        <textarea
          name="symptoms"
          rows={3}
          maxLength={600}
          defaultValue={initial?.symptoms ?? ""}
          disabled={!open}
          className="uv-input min-h-20 py-2"
          placeholder={t("engage.ciSymptomsPlaceholder")}
        />
      </label>
      <fieldset className="flex flex-col gap-1.5 text-sm" disabled={!open}>
        <legend className="mb-1 font-medium">{t("engage.ciSince")}</legend>
        <div className="flex flex-wrap gap-1.5">
          {SINCE.map((k) => (
            <label key={k} className="cursor-pointer">
              <input
                type="radio"
                name="sinceWhen"
                value={k}
                defaultChecked={initial?.sinceWhen === k}
                className="peer sr-only"
              />
              <span className="inline-flex h-8 items-center rounded-full border border-border px-3 text-xs font-medium text-muted-foreground peer-checked:border-brand peer-checked:bg-brand-soft peer-checked:text-brand peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40">
                {t(`engage.${k}`)}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{t("engage.ciAllergies")}</span>
          <input
            name="allergies"
            maxLength={600}
            defaultValue={initial?.allergies ?? ""}
            disabled={!open}
            className="uv-input h-10"
            placeholder={t("engage.ciAllergiesPlaceholder")}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{t("engage.ciMedicines")}</span>
          <input
            name="currentMedicines"
            maxLength={600}
            defaultValue={initial?.currentMedicines ?? ""}
            disabled={!open}
            className="uv-input h-10"
            placeholder={t("engage.ciMedicinesPlaceholder")}
          />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">{t("engage.ciNotes")}</span>
        <textarea
          name="notes"
          rows={2}
          maxLength={600}
          defaultValue={initial?.notes ?? ""}
          disabled={!open}
          className="uv-input min-h-16 py-2"
        />
      </label>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {open ? (
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className="uv-btn-primary h-10">
            {saved ? t("engage.ciUpdate") : t("engage.ciSend")}
          </button>
          {saved ? (
            <span className="db-pop-in inline-flex items-center gap-1.5 text-sm font-medium text-brand">
              <CheckCircle2 className="size-4" aria-hidden />
              {t("engage.ciSent")}
            </span>
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t("engage.ciClosed")}</p>
      )}
    </form>
  );
}
