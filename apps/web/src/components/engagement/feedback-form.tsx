"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Lock } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";

export function FeedbackForm({
  appointmentId,
  initial,
}: {
  appointmentId: string;
  initial: { score: number; comment: string | null } | null;
}) {
  const t = useT();
  const [score, setScore] = useState<number | null>(initial?.score ?? null);
  const [comment, setComment] = useState(initial?.comment ?? "");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (score == null) {
      setError(t("engage.fbPick"));
      return;
    }
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/v1/me/feedback/${appointmentId}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ score, comment }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError(t("engage.fbError"));
      return;
    }
    setDone(score);
  }

  if (done != null) {
    return (
      <div className="uv-panel db-pop-in flex items-start gap-3 p-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
          <CheckCircle2 className="size-5" aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
          <p className="font-medium">{t("engage.fbThanks")}</p>
          {done <= 6 ? <p className="text-sm text-muted-foreground">{t("engage.fbLowNote")}</p> : null}
          {done >= 9 ? (
            <Link href="/patient/reviews" className="uv-btn-secondary h-9 px-4 text-sm">
              {t("engage.fbReviewCta")}
            </Link>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="uv-panel flex flex-col gap-4 p-4 sm:p-5">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{t("engage.fbQuestion")}</legend>
        <div className="grid grid-cols-11 gap-1" role="radiogroup">
          {Array.from({ length: 11 }, (_, n) => {
            const on = score === n;
            const tone = n >= 9 ? "bg-brand text-on-brand border-brand" : n >= 7 ? "bg-brand-soft text-brand-ink border-brand" : "bg-info-soft text-info border-info/60";
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={String(n)}
                onClick={() => setScore(n)}
                className={`grid h-10 place-items-center rounded-lg border text-sm font-semibold tabular-nums transition-all ${
                  on ? `${tone} scale-105 shadow-sm` : "border-border bg-background hover:border-brand hover:text-brand"
                }`}
              >
                {n}
              </button>
            );
          })}
        </div>
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>{t("engage.fbNot")}</span>
          <span>{t("engage.fbVery")}</span>
        </div>
      </fieldset>

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t("engage.fbComment")}
        <textarea
          className="uv-input min-h-24 py-2 font-normal"
          maxLength={1000}
          value={comment}
          placeholder={t("engage.fbCommentPh")}
          onChange={(e) => setComment(e.target.value)}
        />
      </label>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="size-3.5" aria-hidden />
          {t("engage.fbPrivate")}
        </span>
        <button type="submit" disabled={busy} className="uv-btn-primary h-10 px-5 text-sm disabled:opacity-50">
          {initial ? t("engage.fbUpdate") : t("engage.fbSend")}
        </button>
      </div>
    </form>
  );
}
