"use client";

import { trackEvent } from "@/lib/track";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, EyeOff, Loader2, LogIn, Send } from "lucide-react";
import {
  QUESTION_DETAILS_MAX,
  QUESTION_GENDERS,
  QUESTION_TITLE_MAX,
  detectEmergencyText,
  type QuestionGender,
} from "@docbook/validation";
import type { MessageKey } from "@docbook/i18n";
import { useT } from "@/components/i18n/locale-provider";
import { EmergencyBanner } from "@/components/community/care-notices";
import { cn } from "@/lib/utils";

type Speciality = { id: string; name: string; slug: string };
type Concern = { id: string; name: string; hindiName: string | null; slug: string; specialityId: string };

const DRAFT_KEY = "docbook.ask-draft";
const GENDER_LABEL: Record<QuestionGender, MessageKey> = {
  female: "qa.gFemale",
  male: "qa.gMale",
  other: "qa.gOther",
  undisclosed: "qa.gUndisclosed",
};

type Draft = {
  title: string;
  details: string;
  specialityId: string;
  concernId: string;
  forSelf: boolean;
  age: string;
  gender: QuestionGender;
  anonymous: boolean;
};

/** Ask form: dropdowns from real specialities and problems, live emergency check, draft kept across sign-in. */
export function AskForm({
  specialities,
  concerns,
  hindi,
  signedIn,
  enabled,
  initialSpeciality,
}: {
  specialities: Speciality[];
  concerns: Concern[];
  hindi: boolean;
  signedIn: boolean;
  enabled: boolean;
  initialSpeciality: string;
}) {
  const t = useT();
  const [d, setD] = useState<Draft>({
    title: "",
    details: "",
    specialityId: initialSpeciality,
    concernId: "",
    forSelf: true,
    age: "",
    gender: "undisclosed",
    anonymous: true,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ emergency: boolean; selfHarm: boolean } | null>(null);

  // Keep the draft through the sign-in round trip (this tab only).
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(DRAFT_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring a saved draft once on mount
      if (saved) setD((cur) => ({ ...cur, ...(JSON.parse(saved) as Partial<Draft>) }));
    } catch {
      /* storage unavailable */
    }
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    } catch {
      /* storage unavailable */
    }
  }, [d]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((cur) => ({ ...cur, [k]: v }));
  const check = useMemo(() => detectEmergencyText(d.title, d.details), [d.title, d.details]);
  const concernOptions = concerns.filter((c) => c.specialityId === d.specialityId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const age = d.age.trim() === "" ? null : Number(d.age);
    const res = await fetch("/api/v1/questions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: d.title,
        details: d.details,
        specialityId: d.specialityId,
        concernId: d.concernId || null,
        forSelf: d.forSelf,
        ageYears: age,
        gender: d.gender,
        anonymous: d.anonymous,
      }),
    }).catch(() => null);
    const body = (res ? await res.json().catch(() => null) : null) as { message?: string; emergency?: { emergency: boolean; selfHarm: boolean } } | null;
    setBusy(false);
    if (!res?.ok) {
      setError(body?.message ?? t("qa.sendFailed"));
      return;
    }
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      /* ignore */
    }
    trackEvent("question_asked", { speciality: d.specialityId || null });
    setDone(body?.emergency ?? { emergency: false, selfHarm: false });
  }

  if (done) {
    return (
      <div className="db-pop-in flex flex-col gap-4 rounded-3xl border border-brand/30 bg-card p-6 sm:p-8">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-success-soft text-success">
            <CheckCircle2 className="size-6" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-semibold">{t("qa.sentTitle")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("qa.sentBody")}</p>
          </div>
        </div>
        {done.emergency ? <EmergencyBanner selfHarm={done.selfHarm} /> : null}
        <div className="flex flex-wrap gap-2">
          <Link href="/patient/questions" className="uv-btn-primary h-10 gap-2 rounded-xl px-4 text-sm font-semibold">
            {t("qa.myQuestions")}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
          <Link href="/questions" className="uv-btn-secondary h-10 rounded-xl px-4 text-sm">
            {t("qa.browse")}
          </Link>
        </div>
      </div>
    );
  }

  const label = "flex flex-col gap-1.5 text-sm font-medium text-foreground";
  return (
    <form onSubmit={(e) => void submit(e)} className="uv-fade-up flex flex-col gap-5 rounded-3xl border border-border bg-card p-5 sm:p-7" aria-labelledby="ask-title">
      <h2 id="ask-title" className="sr-only">
        {t("qa.askTitle")}
      </h2>
      <label className={label}>
        <span className="flex items-baseline justify-between gap-2">
          {t("qa.fTitle")}
          <span className="text-xs font-normal tabular-nums text-muted-foreground">{t("qa.chars", { n: d.title.length, max: QUESTION_TITLE_MAX })}</span>
        </span>
        <input
          value={d.title}
          onChange={(e) => set("title", e.target.value)}
          maxLength={QUESTION_TITLE_MAX}
          minLength={10}
          required
          placeholder={t("qa.fTitlePh")}
          className="uv-input h-11 rounded-xl text-[15px] font-normal"
        />
      </label>
      <label className={label}>
        <span className="flex items-baseline justify-between gap-2">
          {t("qa.fDetails")}
          <span className="text-xs font-normal tabular-nums text-muted-foreground">{t("qa.chars", { n: d.details.length, max: QUESTION_DETAILS_MAX })}</span>
        </span>
        <textarea
          value={d.details}
          onChange={(e) => set("details", e.target.value)}
          maxLength={QUESTION_DETAILS_MAX}
          minLength={30}
          required
          rows={6}
          placeholder={t("qa.fDetailsPh")}
          className="uv-input h-auto min-h-36 rounded-xl py-2.5 text-[15px] font-normal leading-relaxed"
        />
      </label>

      {check.emergency ? <EmergencyBanner selfHarm={check.selfHarm} /> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>
          {t("qa.fSpeciality")}
          <select
            value={d.specialityId}
            onChange={(e) => setD((cur) => ({ ...cur, specialityId: e.target.value, concernId: "" }))}
            required
            className="uv-input h-11 rounded-xl font-normal"
          >
            <option value="">{t("qa.fChoose")}</option>
            {specialities.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          {t("qa.fConcern")}
          <select
            value={d.concernId}
            onChange={(e) => set("concernId", e.target.value)}
            disabled={!concernOptions.length}
            className="uv-input h-11 rounded-xl font-normal disabled:opacity-60"
          >
            <option value="">{concernOptions.length || !d.specialityId ? t("qa.fChoose") : t("qa.fNoConcerns")}</option>
            {concernOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {hindi && c.hindiName ? c.hindiName : c.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-medium">{t("qa.fWho")}</legend>
        <div role="radiogroup" className="inline-flex w-fit rounded-xl border border-border bg-muted p-1">
          {[true, false].map((self) => (
            <button
              key={String(self)}
              type="button"
              role="radio"
              aria-checked={d.forSelf === self}
              onClick={() => set("forSelf", self)}
              className={cn(
                "h-9 rounded-lg px-4 text-sm font-medium transition-colors",
                d.forSelf === self ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {self ? t("qa.fMe") : t("qa.fSomeone")}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-4">
        <label className={label}>
          {t("qa.fAge")}
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={120}
            value={d.age}
            onChange={(e) => set("age", e.target.value.slice(0, 3))}
            placeholder="34"
            className="uv-input h-11 rounded-xl font-normal"
          />
        </label>
        <label className={label}>
          {t("qa.fGender")}
          <select value={d.gender} onChange={(e) => set("gender", e.target.value as QuestionGender)} className="uv-input h-11 rounded-xl font-normal">
            {QUESTION_GENDERS.map((g) => (
              <option key={g} value={g}>
                {t(GENDER_LABEL[g])}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-background/60 p-3.5">
        <span className="relative mt-0.5 inline-flex">
          <input
            type="checkbox"
            checked={d.anonymous}
            onChange={(e) => set("anonymous", e.target.checked)}
            className="peer sr-only"
          />
          <span className="h-6 w-10 rounded-full bg-muted-foreground/30 transition-colors peer-checked:bg-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring" />
          <span className="absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4" />
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="flex items-center gap-1.5 text-sm font-semibold">
            <EyeOff className="size-4 text-brand" aria-hidden />
            {t("qa.fAnon")}
          </span>
          <span className="text-[13px] text-muted-foreground">{t("qa.fAnonHint")}</span>
        </span>
      </label>

      {error ? (
        <p role="alert" className="rounded-xl bg-destructive-soft px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        {!enabled ? (
          <p className="text-sm text-muted-foreground">{t("qa.paused")}</p>
        ) : signedIn ? (
          <button type="submit" disabled={busy} className="uv-btn-primary h-11 gap-2 rounded-xl px-6 text-sm font-semibold disabled:opacity-60">
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
            {busy ? t("qa.fSending") : t("qa.fSubmit")}
          </button>
        ) : (
          <>
            <Link href="/login?next=/questions/ask" className="uv-btn-primary h-11 gap-2 rounded-xl px-6 text-sm font-semibold">
              <LogIn className="size-4" aria-hidden />
              {t("qa.signInToAsk")}
            </Link>
            <p className="max-w-md text-[13px] text-muted-foreground">{t("qa.signInHint")}</p>
          </>
        )}
      </div>
    </form>
  );
}
